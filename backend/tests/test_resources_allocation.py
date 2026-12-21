from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest

from app.modules.auth.enums import UserRole
from app.modules.resources.allocation.schemas import AllocationIssue, AllocationReturn
from app.modules.resources.allocation.service import AllocationService
from app.modules.resources.errors import ResourceConflict
from app.modules.resources.repository import InMemoryAllocationRepository, InMemoryResourceRepository, InMemoryResourcesStore
from app.modules.resources.resources.schemas import ResourceCreate
from app.modules.resources.resources.service import ResourceService
from test_hr_api import API, create_employee, hr_company, linked_actor
from test_rbac import tokens_for
from test_resources_inventory import RESOURCES, enable_resources, resource_body
from test_tenants import PLANS, onboard, platform, register, registration


def _issue(employee_id):
    return {"assigneeType": "Employee", "assigneeId": str(employee_id), "notes": "Private issue note"}


def test_employee_allocation_lifecycle_grants_entitlement_and_audit(hr_company):
    client, platform, admin, tenant, plan = hr_company
    module_id = enable_resources(client, platform, plan)
    first = create_employee(client, admin, "ALLOC-1")
    second = create_employee(client, admin, "ALLOC-2")
    hr_id = create_employee(client, admin, "ALLOC-HR")
    employee_id = create_employee(client, admin, "ALLOC-EMP")
    hr, _ = tokens_for(linked_actor(tenant, hr_id, UserRole.HR))
    employee, _ = tokens_for(linked_actor(tenant, employee_id, UserRole.EMPLOYEE))
    resource_id = client.post(RESOURCES, headers=admin, json=resource_body("ALLOC-A")).json()["data"]["id"]
    issue_url = f"{RESOURCES}/{resource_id}/allocations"
    assert client.post(issue_url, headers=admin, json={**_issue(first), "assigneeType": "Team"}).status_code == 403
    assert client.post(issue_url, headers=admin, json={**_issue(first), "assigneeType": "Project"}).status_code == 422
    assert client.post(issue_url, headers=admin, json=_issue(uuid4())).status_code == 403
    assert client.post(issue_url, headers=hr, json=_issue(first)).status_code == 403
    assert client.get(API + "/allocations", headers=employee).status_code == 403
    issued = client.post(issue_url, headers=admin, json=_issue(first))
    assert issued.status_code == 201
    allocation_id = issued.json()["data"]["id"]
    assert client.post(issue_url, headers=admin, json=_issue(second)).status_code == 409
    assert client.get(API + "/allocations?limit=1", headers=hr).json()["data"]["total"] == 1
    assert client.get(f"{API}/allocations/{allocation_id}", headers=hr).status_code == 200
    assert len(client.get(issue_url, headers=hr).json()["data"]) == 1
    transfer = client.post(f"{API}/allocations/{allocation_id}/transfer", headers=admin, json=_issue(second))
    assert transfer.status_code == 200 and transfer.json()["data"]["assigneeId"] == second
    reallocated = client.post(f"{API}/allocations/{allocation_id}/reallocate", headers=admin, json=_issue(first))
    assert reallocated.status_code == 201
    replacement = reallocated.json()["data"]["id"]
    assert client.get(f"{API}/allocations/{allocation_id}", headers=hr).json()["data"]["status"] == "Reallocated"
    assert client.post(f"{API}/allocations/{replacement}/return", headers=admin, json={}).status_code == 200
    assert client.get(f"{RESOURCES}/{resource_id}/availability", headers=admin).json()["data"]["isAvailable"] is True
    assert client.get(API + "/allocations?status=Returned&limit=1", headers=hr).json()["data"]["total"] == 1
    events = client.get(API + "/audit/events?module=resources&limit=100", headers=admin).json()["data"]
    assert {("resources." + action, outcome) for action, outcome in [
        ("issue_resource", "success"), ("issue_resource", "failure"),
        ("transfer_resource", "success"), ("reallocate_resource", "success"),
        ("return_resource", "success"),
    ]} <= {(row["action"], row["outcome"]) for row in events}
    assert all(row["tenant_id"] == str(tenant) for row in events)
    assert all(set(row["metadata"]) <= {"http_status"} for row in events)
    assert all("Private issue note" not in str(row) for row in events)
    modules = next(row["module_ids"] for row in client.get(PLANS, headers=platform).json()["data"] if row["id"] == plan)
    assert client.patch(f"{PLANS}/{plan}", headers=platform,
                        json={"module_ids": [mid for mid in modules if mid != module_id]}).status_code == 200
    assert client.get(API + "/allocations", headers=admin).status_code == 403


def test_allocation_tenant_isolation_and_inactive_target(hr_company, monkeypatch):
    client, platform, admin, tenant, plan = hr_company
    enable_resources(client, platform, plan)
    first = create_employee(client, admin, "ALLOC-LOCAL")
    resource_id = client.post(RESOURCES, headers=admin, json=resource_body("ALLOC-TENANT")).json()["data"]["id"]
    allocation_id = client.post(f"{RESOURCES}/{resource_id}/allocations", headers=admin,
                                json=_issue(first)).json()["data"]["id"]
    other = register(client, platform, registration(plan, "alloc-other@example.com"))
    other_admin, _ = onboard(client, platform, other, "alloc-other@example.com", check_replay=False)
    assert client.get(API + "/allocations", headers=other_admin).json()["data"]["total"] == 0
    assert client.get(f"{API}/allocations/{allocation_id}", headers=other_admin).status_code == 404
    assert client.get(f"{RESOURCES}/{resource_id}/allocations", headers=other_admin).status_code == 404
    assert client.post(f"{API}/allocations/{allocation_id}/return", headers=other_admin, json={}).status_code == 404
    other_employee = create_employee(client, other_admin, "ALLOC-FOREIGN")
    assert client.post(f"{API}/allocations/{allocation_id}/transfer", headers=admin,
                       json=_issue(other_employee)).status_code == 403
    directory = client.app.state.settings_service.hr
    monkeypatch.setattr(client.app.state.settings_service, "hr", None)
    assert client.post(f"{API}/allocations/{allocation_id}/transfer", headers=admin,
                       json=_issue(first)).status_code == 403
    monkeypatch.setattr(client.app.state.settings_service, "hr", directory)
    assert client.patch(f"{API}/employees/{first}/status", headers=admin,
                        json={"employmentStatus": "Inactive"}).status_code == 200
    assert client.post(f"{API}/allocations/{allocation_id}/transfer", headers=admin,
                       json=_issue(first)).status_code == 403
    assert client.get(f"{API}/allocations/{allocation_id}", headers=admin).json()["data"]["status"] == "Active"
    assert client.get(API + "/allocations?limit=1", headers=admin).json()["data"]["total"] == 1
    other_events = client.get(API + "/audit/events?module=resources", headers=other_admin).json()["data"]
    assert all(row["tenant_id"] != str(tenant) for row in other_events)


def test_team_allocation_uses_authoritative_tenant_team(hr_company):
    client, platform, admin, tenant, plan = hr_company
    enable_resources(client, platform, plan)
    schema = client.get("/openapi.json").json()
    assert schema["components"]["schemas"]["AssigneeType"]["enum"] == ["Employee", "Team"]
    department = client.post(f"{API}/departments", headers=admin, json={"name": "Assets department"})
    assert department.status_code == 201
    department_id = department.json()["data"]["id"]
    team = client.post(f"{API}/teams", headers=admin,
                       json={"name": "Assets team", "departmentId": department_id})
    assert team.status_code == 201
    team_id = team.json()["data"]["id"]
    asset_id = client.post(RESOURCES, headers=admin, json=resource_body("TEAM-ASSET")).json()["data"]["id"]
    issue_url = f"{RESOURCES}/{asset_id}/allocations"
    team_target = {"assigneeType": "Team", "assigneeId": team_id}
    issued = client.post(issue_url, headers=admin, json=team_target)
    assert issued.status_code == 201 and issued.json()["data"]["assigneeType"] == "Team"
    allocation_id = issued.json()["data"]["id"]
    assert client.get(f"{API}/allocations?assigneeType=Team&assigneeId={team_id}",
                      headers=admin).json()["data"]["total"] == 1
    assert client.post(f"{API}/allocations/{allocation_id}/transfer", headers=admin,
                       json={"assigneeType": "Project", "assigneeId": str(uuid4())}).status_code == 422
    assert client.post(f"{API}/allocations/{allocation_id}/transfer", headers=admin,
                       json=team_target).status_code == 200
    assert client.post(f"{API}/allocations/{allocation_id}/reallocate", headers=admin,
                       json=team_target).status_code == 201
    replacement = client.get(f"{API}/allocations?status=Active", headers=admin).json()["data"]["items"][0]["id"]
    assert client.patch(f"{API}/teams/{team_id}", headers=admin,
                        json={"status": "Inactive"}).status_code == 200
    assert client.post(f"{API}/allocations/{replacement}/transfer", headers=admin,
                       json=team_target).status_code == 403
    assert client.get(f"{API}/allocations/{replacement}", headers=admin).json()["data"]["status"] == "Active"
    assert client.post(f"{API}/allocations/{replacement}/return", headers=admin, json={}).status_code == 200
    other = register(client, platform, registration(plan, "team-other@example.com"))
    other_admin, _ = onboard(client, platform, other, "team-other@example.com", check_replay=False)
    other_department = client.post(f"{API}/departments", headers=other_admin,
                                   json={"name": "Other department"}).json()["data"]["id"]
    other_team = client.post(f"{API}/teams", headers=other_admin,
                             json={"name": "Other team", "departmentId": other_department}).json()["data"]["id"]
    assert client.post(issue_url, headers=admin,
                       json={"assigneeType": "Team", "assigneeId": other_team}).status_code == 403


def test_allocation_concurrent_issue_and_rollback_after_partial_write():
    store = InMemoryResourcesStore()
    resource = ResourceService(InMemoryResourceRepository(store)).create(
        ResourceCreate(assetTag="CONCURRENT", name="Asset", category="Laptop"))
    repo = InMemoryAllocationRepository(store)
    service = AllocationService(repo)
    employee = uuid4()

    def issue(_):
        try:
            service.issue(resource.id, AllocationIssue(assigneeType="Employee", assigneeId=employee))
            return "created"
        except ResourceConflict:
            return "conflict"

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(issue, (1, 2))) == ["conflict", "created"]
    assert len(store.allocations) == 1
    allocation = next(iter(store.allocations.values()))
    before_events = len(store.availability_events[resource.id])
    original = repo.add_availability_event

    def fail_after_write(resource_id, event):
        original(resource_id, event)
        raise RuntimeError("injected write failure")

    repo.add_availability_event = fail_after_write
    with pytest.raises(RuntimeError):
        service.return_resource(allocation.id, AllocationReturn())
    assert store.allocations[allocation.id].status == "Active"
    assert store.resources[resource.id].status == "Allocated"
    assert len(store.availability_events[resource.id]) == before_events


def test_issue_and_reallocate_rollback_after_partial_write():
    store = InMemoryResourcesStore()
    resource = ResourceService(InMemoryResourceRepository(store)).create(
        ResourceCreate(assetTag="ROLLBACK", name="Asset", category="Laptop"))
    repo = InMemoryAllocationRepository(store)
    service = AllocationService(repo)
    payload = AllocationIssue(assigneeType="Employee", assigneeId=uuid4())
    original_event = repo.add_availability_event

    def fail_event(resource_id, event):
        original_event(resource_id, event)
        raise RuntimeError("injected write failure")

    repo.add_availability_event = fail_event
    with pytest.raises(RuntimeError):
        service.issue(resource.id, payload)
    assert store.allocations == {}
    assert store.resources[resource.id].status == "Available"
    assert store.availability_events.get(resource.id) is None

    repo.add_availability_event = original_event
    initial = service.issue(resource.id, payload)
    original_add = repo.add

    def fail_add(allocation):
        original_add(allocation)
        raise RuntimeError("injected write failure")

    repo.add = fail_add
    with pytest.raises(RuntimeError):
        service.reallocate(initial.id, payload)
    assert len(store.allocations) == 1
    assert store.allocations[initial.id].status == "Active"
    assert store.resources[resource.id].status == "Allocated"
