import asyncio
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException

from app.main import app
from app.modules.auth.enums import UserRole
from app.modules.planning.contracts import AuthorizationDenied, SettingsActor
from app.modules.planning.service import PlanningService
from app.modules.settings.hr import EmployeeMembership
from test_hr_api import API, hr_company
from test_tenants import PLANS, onboard, platform, register, registration


def _enable_module(client, platform, plan_id, code):
    modules = client.get(API + "/module-registry", headers=platform).json()["data"]
    module_id = next(item["id"] for item in modules if item["code"] == code)
    plan = next(item for item in client.get(PLANS, headers=platform).json()["data"]
                if item["id"] == plan_id)
    result = client.patch(f"{PLANS}/{plan_id}", headers=platform,
                          json={"module_ids": [*plan["module_ids"], module_id]})
    assert result.status_code == 200


def test_planning_requires_entitlement_and_company_admin_grant(hr_company):
    client, platform, admin, tenant_id, plan_id = hr_company
    planning = API + "/planning/plans"
    registry = client.get(API + "/module-registry", headers=platform)
    assert registry.status_code == 200
    assert any(item["code"] == "planning" for item in registry.json()["data"])
    assert client.get(planning, headers=admin).status_code == 403
    assert not any(
        app.state.settings_service.permissions.by_id(permission_id).module == "planning"
        for permission_id, _ in app.state.settings_service.grant_pairs(
            tenant_id, frozenset({UserRole.EMPLOYEE}),
        )
    )
    denied = [event for event in app.state.audit_service.list_events(tenant_id)
              if event.module == "planning" and event.outcome == "failure"]
    assert denied

    _enable_module(client, platform, plan_id, "planning")
    response = client.get(planning, headers=admin)
    assert response.status_code == 200
    permissions = client.get(API + "/settings/me/permissions", headers=admin)
    assert any(item["module"] == "planning" and item["scope"] == "company"
               for item in permissions.json()["data"])


def test_closed_won_crm_record_creates_tenant_scoped_planning_record(hr_company):
    client, platform, admin, tenant_id, plan_id = hr_company
    _enable_module(client, platform, plan_id, "crm")
    _enable_module(client, platform, plan_id, "planning")
    created = client.post(API + "/opportunities", headers=admin, json={
        "opportunityName": "Planning intake verification",
        "accountName": "Planning verification account",
        "currency": "INR", "amount": "120000.00", "closeDate": "2026-12-30",
        "stage": "Negotiation",
    })
    assert created.status_code == 201
    opportunity_id = created.json()["data"]["id"]

    changed = client.patch(API + f"/opportunities/{opportunity_id}/stage", headers=admin,
                           json={"stage": "Closed Won"})
    assert changed.status_code == 200
    plans = client.get(API + "/planning/plans", headers=admin)
    assert plans.status_code == 200
    items = plans.json()["items"]
    assert len(items) == 1
    assert items[0]["source_opportunity_id"] == opportunity_id
    assert items[0]["opportunity_name"] == "Planning intake verification"
    assert items[0]["tenant_id"] == str(tenant_id)

    second_company = register(client, platform, registration(plan_id, "planning-other@example.com"))
    other_admin, other_identity = onboard(client, platform, second_company, "planning-other@example.com",
                                          check_replay=False)
    assert client.get(API + "/planning/plans", headers=other_admin).json()["items"] == []
    assert client.get(API + f"/planning/plans/{items[0]['id']}", headers=other_admin).status_code == 404

    replay = client.patch(API + f"/opportunities/{opportunity_id}/stage", headers=admin,
                          json={"stage": "Closed Won"})
    assert replay.status_code == 200
    assert len(client.get(API + "/planning/plans", headers=admin).json()["items"]) == 1
    events = [event for event in app.state.audit_service.list_events(tenant_id)
              if event.action == "planning.opportunity_handoff"]
    assert events and all(event.outcome == "success" for event in events)


def test_planning_work_assignees_require_verified_same_tenant_hr_membership():
    tenant, employee, actor_id = uuid4(), uuid4(), uuid4()

    class Directory:
        def __init__(self):
            self.calls = []

        def get_membership(self, tenant_id, employee_id):
            self.calls.append((tenant_id, employee_id))
            if tenant_id == tenant and employee_id == employee:
                return EmployeeMembership(tenant_id=tenant, employee_id=employee, active=True)
            return None

    class Backend:
        async def execute(self, operation, **kwargs):
            return {"operation": operation, "item": {"id": str(uuid4())}}

    class Policy:
        def __init__(self, allowed):
            self.allowed = allowed

        async def authorize(self, *args, **kwargs):
            return self.allowed

    class Audit:
        async def record_security_event(self, **kwargs):
            return None

    actor = SettingsActor(subject_id=str(actor_id), tenant_id=str(tenant))
    directory = Directory()
    service = PlanningService(backend=Backend(), policy=Policy(True), audit=Audit(),
                              employee_directory=directory)
    allowed = asyncio.run(service.execute("planning.work_items.create", actor=actor,
        payload={"assignee_ids": [str(employee)]}, path_params={"plan_id": str(uuid4())}))
    assert allowed["operation"] == "planning.work_items.create"
    assert directory.calls == [(tenant, employee)]

    directory.calls.clear()
    with pytest.raises(HTTPException) as denied:
        asyncio.run(service.execute("planning.work_items.create", actor=actor,
            payload={"assignee_ids": [str(uuid4())]}, path_params={"plan_id": str(uuid4())}))
    assert denied.value.status_code == 422

    directory.calls.clear()
    unauthorized = PlanningService(backend=Backend(), policy=Policy(False), audit=Audit(),
                                   employee_directory=directory)
    with pytest.raises(AuthorizationDenied):
        asyncio.run(unauthorized.execute("planning.work_items.create", actor=actor,
            payload={"assignee_ids": [str(employee)]}, path_params={"plan_id": str(uuid4())}))
    assert directory.calls == []
