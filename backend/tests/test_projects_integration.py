from datetime import date, timedelta
from uuid import UUID, uuid4

from app.main import app
from app.modules.auth.enums import UserRole
from app.modules.projects.router import ROUTES
from test_hr_api import API, create_employee, hr_company, linked_actor
from test_rbac import tokens_for
from test_tenants import onboard, register, registration

pytest_plugins = ("test_tenants", "test_hr_api")


def enable_modules(client, platform, plan_id, codes):
    modules = client.get(API + "/module-registry", headers=platform).json()["data"]
    plan = next(row for row in client.get(API + "/subscription-plans", headers=platform).json()["data"]
                if row["id"] == str(plan_id))
    ids = [row["id"] for row in modules if row["code"] in set(codes)]
    updated = client.patch(f"{API}/subscription-plans/{plan_id}", headers=platform,
                           json={"module_ids": ids})
    assert updated.status_code == 200, updated.text


def create_project(client, admin, name="Project integration test", **fields):
    response = client.post(API + "/projects", headers=admin,
                           json={"name": name, **fields})
    assert response.status_code == 201, response.text
    return response.json()["item"]


def test_projects_routes_permissions_entitlement_and_tenant_isolation(hr_company):
    client, platform, admin, tenant, plan_id = hr_company
    project_routes = {(method, path) for method, path, _, _ in ROUTES}
    openapi = client.get("/openapi.json").json()["paths"]
    host_routes = {(method.upper(), path) for path, methods in openapi.items()
                   for method in methods}
    assert project_routes <= host_routes
    assert client.get(API + "/projects", headers=admin).status_code == 403
    project_permissions = [definition for definition in app.state.settings_service.permissions.list()
                           if definition.module == "projects"]
    assert project_permissions
    admin_grants = app.state.settings_service.grant_pairs(tenant, frozenset({UserRole.COMPANY_ADMIN}))
    assert all((definition.id, next(iter(definition.scopes))) in admin_grants
               for definition in project_permissions)
    employee_grants = app.state.settings_service.grant_pairs(tenant, frozenset({UserRole.EMPLOYEE}))
    assert not any(definition.id == permission_id for definition in project_permissions
                   for permission_id, _ in employee_grants)
    denied_events = [event for event in app.state.audit_service.list_events(tenant)
                     if event.module == "projects" and event.outcome == "failure"]
    assert denied_events

    enable_modules(client, platform, plan_id, {"hr", "projects"})
    planning_id = str(uuid4())
    project = create_project(client, admin, planning_plan_id=planning_id)
    assert project["planning_plan_id"] == planning_id
    replay = create_project(client, admin, planning_plan_id=planning_id)
    assert replay["id"] == project["id"]

    second_company = register(client, platform,
                              registration(plan_id, "projects-other-admin@example.com"))
    other_admin, identity = onboard(client, platform, second_company,
                                    "projects-other-admin@example.com", check_replay=False)
    assert client.get(API + "/projects", headers=other_admin).json()["items"] == []
    assert client.get(f"{API}/projects/{project['id']}", headers=other_admin).status_code == 404
    assert client.post(API + "/projects", headers=admin,
                       json={"name": "Spoofed", "tenant_id": identity["tenant_id"]}).status_code == 422


def test_projects_uses_verified_hr_directory_and_central_audit(hr_company):
    client, platform, admin, tenant, plan_id = hr_company
    enable_modules(client, platform, plan_id, {"hr", "projects"})
    employee_id = create_employee(client, admin, "PROJECT-MEMBER")
    project = create_project(client, admin)
    assigned = client.post(f"{API}/projects/{project['id']}/team", headers=admin,
                           json={"employee_ids": [employee_id]})
    assert assigned.status_code == 200, assigned.text
    listing = client.get(f"{API}/employees/{employee_id}/projects", headers=admin)
    assert listing.status_code == 200
    assert [item["id"] for item in listing.json()["items"]] == [project["id"]]

    employee_headers, _ = tokens_for(linked_actor(tenant, employee_id, UserRole.EMPLOYEE))
    assert client.get(API + "/projects", headers=employee_headers).status_code == 403

    foreign_company = register(client, platform,
                               registration(plan_id, "projects-foreign-admin@example.com"))
    foreign_admin, _ = onboard(client, platform, foreign_company,
                               "projects-foreign-admin@example.com", check_replay=False)
    foreign_employee = create_employee(client, foreign_admin, "PROJECT-FOREIGN")
    assert client.post(f"{API}/projects/{project['id']}/team", headers=admin,
                       json={"employee_ids": [foreign_employee]}).status_code == 404

    deactivated = client.patch(f"{API}/employees/{employee_id}/status", headers=admin,
                               json={"employmentStatus": "Inactive"})
    assert deactivated.status_code == 200
    assert client.post(f"{API}/projects/{project['id']}/team", headers=admin,
                       json={"employee_ids": [employee_id]}).status_code == 422
    assert client.get(f"{API}/employees/{employee_id}/projects", headers=admin).status_code == 200

    missing = str(uuid4())
    rejected = client.post(f"{API}/projects/{project['id']}/team", headers=admin,
                           json={"employee_ids": [missing]})
    assert rejected.status_code == 404
    events = [event for event in app.state.audit_service.list_events(tenant)
              if event.module == "projects" and event.resource_id == UUID(project["id"])]
    assert any(event.action == "teams.assign" and event.outcome == "success" for event in events)
    assert any(event.action == "teams.assign" and event.outcome == "failure" for event in events)
    assert all(set(event.metadata) <= {"http_status", "affected_count"} for event in events)


def test_projects_owner_module_operations_fail_closed_when_unavailable(hr_company):
    client, platform, admin, _, plan_id = hr_company
    enable_modules(client, platform, plan_id, {"hr", "projects"})
    project = create_project(client, admin)
    documents = client.post(f"{API}/projects/{project['id']}/documents", headers=admin,
                            json={"document_id": str(uuid4())})
    assert documents.status_code == 503
    roi = client.get(f"{API}/projects/{project['id']}/roi", headers=admin)
    assert roi.status_code == 503


def test_closed_won_planning_completion_creates_one_linked_project(hr_company):
    client, platform, admin, tenant, plan_id = hr_company
    enable_modules(client, platform, plan_id, {"hr", "crm", "planning", "projects"})
    created = client.post(API + "/opportunities", headers=admin, json={
        "opportunityName": "Planning handoff project",
        "accountName": "Handoff account", "currency": "INR", "amount": "1000.00",
        "closeDate": "2026-12-30", "stage": "Negotiation",
    })
    assert created.status_code == 201, created.text
    opportunity_id = created.json()["data"]["id"]
    closed = client.patch(f"{API}/opportunities/{opportunity_id}/stage", headers=admin,
                          json={"stage": "Closed Won"})
    assert closed.status_code == 200, closed.text
    plans = client.get(API + "/planning/plans", headers=admin).json()["items"]
    assert len(plans) == 1
    plan_id = plans[0]["id"]

    requirement = client.post(f"{API}/planning/plans/{plan_id}/requirements", headers=admin,
                              json={"discipline": "software", "title": "Handoff requirement"})
    assert requirement.status_code == 200
    requirement_id = requirement.json()["item"]["id"]
    assert client.patch(f"{API}/planning/requirements/{requirement_id}", headers=admin,
                        json={"status": "approved"}).status_code == 200

    start = date.today()
    deadline = start + timedelta(days=5)
    scheduled = client.put(f"{API}/planning/plans/{plan_id}/schedule", headers=admin, json={
        "start_date": start.isoformat(), "deadline": deadline.isoformat(),
        "working_days": list(range(7)), "software_daily_capacity_hours": 8,
        "hardware_daily_capacity_hours": 8,
    })
    assert scheduled.status_code == 200, scheduled.text
    work = client.post(f"{API}/planning/plans/{plan_id}/work-items", headers=admin, json={
        "discipline": "software", "title": "Complete handoff work",
        "scheduled_date": start.isoformat(), "estimated_hours": 1,
        "requirement_ids": [requirement_id],
    })
    assert work.status_code == 200
    work_id = work.json()["item"]["id"]
    assert client.patch(f"{API}/planning/work-items/{work_id}", headers=admin, json={
        "status": "completed", "actual_hours": 1, "completion_note": "Verified",
    }).status_code == 200
    assert client.patch(f"{API}/planning/requirements/{requirement_id}", headers=admin,
                        json={"status": "verified"}).status_code == 200

    completed = client.post(f"{API}/planning/plans/{plan_id}/complete", headers=admin,
                            json={"completion_summary": "Ready for project execution"})
    assert completed.status_code == 200, completed.text
    project = completed.json()["project"]
    assert project["planning_plan_id"] == plan_id
    assert project["opportunity_id"] == plans[0]["opportunity_id"]
    assert len(client.get(API + "/projects", headers=admin).json()["items"]) == 1

    replay = client.post(f"{API}/planning/plans/{plan_id}/complete", headers=admin,
                         json={"completion_summary": "Retry after response loss"})
    assert replay.status_code == 200, replay.text
    assert replay.json()["project"]["id"] == project["id"]
    assert len(client.get(API + "/projects", headers=admin).json()["items"]) == 1
    handoff_events = [event for event in app.state.audit_service.list_events(tenant)
                      if event.action == "projects.create"
                      and event.resource_id == UUID(project["id"])]
    assert handoff_events and any(event.outcome == "success" for event in handoff_events)
