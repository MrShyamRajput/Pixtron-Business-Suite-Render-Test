from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from threading import Barrier
from uuid import UUID, uuid4

import pytest
from fastapi import APIRouter, Depends, HTTPException
from fastapi.testclient import TestClient

from app.core.security import hash_password
from app.core.tokens import decode_access_token
from app.main import app, settings
from app.modules.auth.enums import UserRole, UserStatus
from app.modules.auth.models import User
from app.modules.auth.session_service import SessionService
from app.modules.settings.dependencies import require_permission
from app.modules.settings.hr import EmployeeMembership
from app.modules.settings.models import DataScope, PermissionDefinition
from app.modules.settings.repositories import RoleConflict
from app.modules.settings.scopes import ResourceScope, ScopeAccess
from test_password_api import login_test_admin
from test_tenants import AUTH, PLANS, onboard, register, registration


SETTINGS = "/api/v1/settings"
REPORTS = "/__test__/rbac/reports"


class HRFixture:
    def __init__(self):
        self.memberships = {}

    def get_membership(self, tenant_id, employee_id):
        return self.memberships.get((tenant_id, employee_id))


@pytest.fixture
def context(monkeypatch):
    routes = APIRouter()
    records = []

    @routes.get(REPORTS)
    def list_reports(access: ScopeAccess = Depends(require_permission("reports", "record", "read"))):
        visible = access.filter(records, lambda record: record)
        return {"count": len(visible), "first_page": len(visible[:1])}

    @routes.get(REPORTS + "/{index}")
    @routes.patch(REPORTS + "/{index}")
    @routes.delete(REPORTS + "/{index}")
    def read_report(index: int, access: ScopeAccess = Depends(require_permission("reports", "record", "read"))):
        access.require(records[index])
        return {"success": True}

    monkeypatch.setattr(app.router, "routes", [*app.router.routes, *routes.routes])
    with TestClient(app) as client:
        platform = login_test_admin(client)
        module = client.post("/api/v1/module-registry", headers=platform,
                             json={"code": "reports", "name": "Reports"}).json()["data"]["id"]
        plan = client.post(PLANS, headers=platform,
                           json={"name": "Reporting", "module_ids": [module]}).json()["data"]["id"]
        company = register(client, platform, registration(plan))
        admin, _ = onboard(client, platform, company)
        tenant = UUID(company.rsplit("/", 1)[1])
        service = app.state.settings_service
        hr = HRFixture()
        service.hr = hr
        permission = PermissionDefinition(
            module="reports", feature="record", action="read", scopes=frozenset(DataScope),
        )
        service.permissions.register(permission)
        yield client, platform, admin, tenant, service, hr, permission, records


def user(tenant, role=UserRole.EMPLOYEE, *, password_hash=None, mfa=True):
    return app.state.user_repository.create(User(
        name="Fixture", email=f"user-{uuid4().hex}@example.com", tenant_id=tenant,
        role=role, status=UserStatus.ACTIVE, mfa_enabled=mfa, password_hash=password_hash,
    ))


def tokens_for(actor):
    tokens = SessionService(app.state.session_repository, settings).create_session(actor)
    claims = decode_access_token(tokens.access_token, settings)
    return {"Authorization": f"Bearer {tokens.access_token}"}, {
        "session_id": claims["sid"], "user_id": claims["sub"],
        "tenant_id": claims["tenant_id"], "refresh_token": tokens.refresh_token,
    }


def roles(client, admin):
    return {row["code"]: row["id"] for row in client.get(f"{SETTINGS}/roles", headers=admin).json()["data"]}


def write_grants(client, admin, role_id, *items):
    return client.put(f"{SETTINGS}/roles/{role_id}/permissions", headers=admin, json={
        "grants": [{"permission_id": str(permission.id), "scope": scope} for permission, scope in items],
    })


def assign(client, actor, target, role_id, tenant=None):
    prefix = f"{SETTINGS}/tenants/{tenant}" if tenant else SETTINGS
    return client.put(f"{prefix}/users/{target.id}/role", headers=actor, json={"role_id": str(role_id)})


def test_dynamic_scopes_and_subscription(context):
    client, platform, admin, tenant, service, hr, permission, records = context
    role_ids = roles(client, admin)
    protected = service.permissions.get(("company", "profile", "update_contact"))
    listing = client.get(f"{SETTINGS}/roles/{role_ids['company_admin']}/permissions", headers=admin)
    assert any(row["permission_id"] == str(protected.id) for row in listing.json()["data"])
    grants = client.get(f"{SETTINGS}/roles/{role_ids['manager']}/permissions", headers=admin).json()["data"]
    assert grants
    assert all(service.permissions.by_id(UUID(grant["permission_id"])).module == "hr" for grant in grants)
    assert write_grants(client, admin, role_ids["company_admin"]).status_code == 403
    assert write_grants(client, admin, role_ids["manager"], (protected, "company")).status_code == 403
    assert write_grants(client, admin, role_ids["manager"], (permission, "own"), (permission, "team")).status_code == 422
    absent = replace(permission, id=uuid4())
    assert write_grants(client, admin, role_ids["manager"], (absent, "company")).status_code == 422

    limited = replace(permission, id=uuid4(), action="update", scopes=frozenset({DataScope.OWN}))
    service.permissions.register(limited)
    assert write_grants(client, admin, role_ids["manager"], (limited, "team")).status_code == 422

    actor = user(tenant, UserRole.MANAGER)
    headers, _ = tokens_for(actor)
    employee, teammate, department_peer, inactive, missing = (uuid4() for _ in range(5))
    team, department = uuid4(), uuid4()
    for identifier, teams, departments, active in (
        (employee, {team}, {department}, True), (teammate, {team}, set(), True),
        (department_peer, set(), {department}, True), (inactive, {team}, {department}, False),
    ):
        hr.memberships[(tenant, identifier)] = EmployeeMembership(
            tenant_id=tenant, employee_id=identifier, active=active, team_ids=frozenset(teams),
            department_ids=frozenset(departments),
        )
    service.link_employee(tenant, actor.id, employee)
    records.extend([
        ResourceScope(tenant_id=tenant, owner_user_id=actor.id, employee_id=employee),
        ResourceScope(tenant_id=tenant, employee_id=teammate),
        ResourceScope(tenant_id=tenant, employee_id=department_peer),
        ResourceScope(tenant_id=tenant, employee_id=inactive),
        ResourceScope(tenant_id=tenant, employee_id=missing),
        ResourceScope(tenant_id=uuid4(), owner_user_id=actor.id, employee_id=employee),
    ])
    assert client.get(REPORTS, headers=headers).status_code == 403
    custom = client.post(f"{SETTINGS}/roles", headers=admin, json={"name": "Reporting role"}).json()["data"]
    assert write_grants(client, admin, custom["id"], (permission, "own")).status_code == 200
    assert client.get(f"{SETTINGS}/roles/{custom['id']}/permissions", headers=admin).json()["data"] == [
        {"permission_id": str(permission.id), "scope": "own"},
    ]

    for scope, allowed in (("own", {0}), ("team", {0, 1}), ("department", {0, 2}), ("company", set(range(5)))):
        assert write_grants(client, admin, role_ids["manager"], (permission, scope)).status_code == 200
        summary = client.get(REPORTS, headers=headers)
        assert summary.json() == {"count": len(allowed), "first_page": 1}
        for index in range(len(records)):
            assert client.get(f"{REPORTS}/{index}", headers=headers).status_code == (200 if index in allowed else 403)

    assert client.patch(f"{REPORTS}/0", headers=headers).status_code == 200
    assert client.delete(f"{REPORTS}/5", headers=headers).status_code == 403
    assert write_grants(client, admin, role_ids["manager"], (absent, "own")).status_code == 422
    assert client.get(REPORTS, headers=headers).json()["count"] == 5
    assert write_grants(client, admin, role_ids["manager"], (permission, "team")).status_code == 200
    hr.memberships[(tenant, teammate)] = replace(hr.memberships[(tenant, teammate)], active=False)
    assert client.get(REPORTS, headers=headers).json()["count"] == 1
    del hr.memberships[(tenant, employee)]
    assert client.get(REPORTS, headers=headers).json()["count"] == 0

    assert write_grants(client, admin, role_ids["manager"], (permission, "company")).status_code == 200
    assert write_grants(client, admin, role_ids["manager"]).status_code == 200
    assert client.get(REPORTS, headers=headers).status_code == 403
    assert write_grants(client, admin, role_ids["manager"], (permission, "company")).status_code == 200
    plan = client.get(PLANS, headers=platform).json()["data"][0]["id"]
    assert client.patch(f"{PLANS}/{plan}", headers=platform, json={"module_ids": []}).status_code == 200
    assert client.get(REPORTS, headers=headers).status_code == 403
    assert client.get(f"{AUTH}/me", headers=headers).status_code == 200
    assert client.get(f"{SETTINGS}/roles", headers=admin).status_code == 200
    expired = str(datetime.now(UTC).date() - timedelta(days=1))
    assignment = {"plan_id": plan, "start_date": expired, "expiry_date": expired}
    assert client.put(f"/api/v1/companies/{tenant}/subscription", headers=platform, json=assignment).status_code == 200
    assert client.get(REPORTS, headers=headers).status_code == 401


def test_role_assignment_delegation_and_admin_protection(context):
    client, platform, admin, tenant, service, _, permission, _ = context
    role_ids = roles(client, admin)
    assert write_grants(client, admin, role_ids["employee"]).status_code == 200
    assert client.get(f"{SETTINGS}/tenants/{tenant}/roles", headers=platform).status_code == 200
    company_admin = app.state.user_repository.get_by_email("owner@example.com")
    delegate = user(tenant, UserRole.MANAGER)
    target = user(tenant)
    foreign = user(uuid4())
    d_headers, _ = tokens_for(delegate)
    target_headers, target_refresh = tokens_for(target)
    target_challenge = app.state.mfa_challenge_repository.create(target.id, tenant, "verification", 5)
    assert assign(client, admin, company_admin, role_ids["employee"]).status_code == 403
    assert assign(client, admin, target, role_ids["company_admin"]).status_code == 403
    assert assign(client, platform, company_admin, role_ids["employee"], tenant).status_code == 409
    assert assign(client, admin, foreign, role_ids["manager"]).status_code == 404
    other_role = service.roles.list(foreign.tenant_id)[0]
    assert assign(client, admin, target, other_role.id).status_code == 404
    assert assign(client, d_headers, target, role_ids["hr"]).status_code == 403

    authority = f"{SETTINGS}/users/{delegate.id}/role-assignment-authority"
    assert client.put(authority, headers=admin, json={"enabled": True}).status_code == 200
    assert client.put(f"{SETTINGS}/users/{target.id}/role-assignment-authority",
                      headers=d_headers, json={"enabled": True}).status_code == 403
    assert assign(client, d_headers, delegate, role_ids["employee"]).status_code == 403
    assert write_grants(client, admin, role_ids["hr"], (permission, "company")).status_code == 200
    assert assign(client, d_headers, target, role_ids["hr"]).status_code == 403

    assert write_grants(client, admin, role_ids["manager"], (permission, "own")).status_code == 200
    assert assign(client, d_headers, target, role_ids["hr"]).status_code == 403
    assert write_grants(client, admin, role_ids["manager"], (permission, "company")).status_code == 200
    assert assign(client, d_headers, target, role_ids["hr"]).status_code == 200
    assert client.get(f"{AUTH}/me", headers=target_headers).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=target_refresh).status_code == 401
    assert app.state.mfa_challenge_repository.get_active(target_challenge.id) is None
    assert client.put(authority, headers=admin, json={"enabled": False}).status_code == 200
    assert assign(client, d_headers, target, role_ids["employee"]).status_code == 403

    assert assign(client, platform, target, role_ids["company_admin"], tenant).status_code == 200
    assert assign(client, platform, company_admin, role_ids["employee"], tenant).status_code == 200
    assert client.get(f"{AUTH}/me", headers=admin).status_code == 401
    events = app.state.audit_service.list_events(tenant)
    assert {event.outcome for event in events if event.action == "settings.assign_user_role"} == {"success", "failure"}
    assert any(event.action == "settings.assign_company_admin" and event.target_id == target.id
               and event.outcome == "success" for event in events)


def test_concurrent_assignment_and_deletion_cannot_leave_dangling_role(context):
    _, _, _, tenant, service, _, _, _ = context
    actor = app.state.user_repository.get_by_email("owner@example.com")
    target = user(tenant)
    role = service.roles.create(tenant, "Race")
    barrier = Barrier(2)

    def run(operation, *args):
        barrier.wait(timeout=5)
        try:
            operation(*args)
            return True
        except (LookupError, RoleConflict):
            return False

    with ThreadPoolExecutor(max_workers=2) as executor:
        assignment = executor.submit(run, service.assign_role, actor, tenant, target.id, role.id)
        deletion = executor.submit(run, service.delete_role, tenant, role.id)
        assigned, deleted = assignment.result(), deletion.result()
    assert assigned != deleted
    current = app.state.user_repository.get_by_id(target.id, tenant)
    assert (current.role == role.code) == assigned
    assert (service.roles.find_by_code(tenant, role.code) is not None) == assigned


def test_trusted_hr_deactivation_and_linking(context):
    client, _, _, tenant, service, hr, _, _ = context
    employee_id = uuid4()
    password = "Phase1-Test-Password!"
    actor = user(tenant, UserRole.COMPANY_ADMIN, password_hash=hash_password(password))
    another = user(tenant)
    foreign = uuid4()
    hr.memberships[(foreign, employee_id)] = EmployeeMembership(
        tenant_id=foreign, employee_id=employee_id, active=True,
    )
    with pytest.raises(ValueError):
        service.link_employee(tenant, actor.id, employee_id)
    hr.memberships[(tenant, employee_id)] = EmployeeMembership(
        tenant_id=tenant, employee_id=employee_id, active=True, login_email=actor.email,
    )
    service.link_employee(tenant, actor.id, employee_id)
    with pytest.raises(ValueError):
        service.link_employee(tenant, another.id, employee_id)

    headers, refresh = tokens_for(actor)
    login = client.post(f"{AUTH}/login", json={"email": actor.email, "password": password})
    assert login.status_code == 200
    challenge = UUID(login.json()["challenge_id"])
    service.employee_deactivated(tenant, employee_id)
    assert client.get(f"{AUTH}/me", headers=headers).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    assert app.state.mfa_challenge_repository.get_active(challenge) is None
    assert client.post(f"{AUTH}/login", json={"email": actor.email, "password": password}).status_code == 401
    service.employee_deactivated(tenant, uuid4())
    events = app.state.audit_service.list_events(tenant)
    assert any(event.action == "settings.employee_deactivated" and event.target_id == actor.id
               for event in events)
    assert {event.outcome for event in events if event.action == "settings.link_employee"} == {"success", "failure"}
