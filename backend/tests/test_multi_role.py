from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import UUID, uuid4

import pytest

from app.core.config import get_settings
from app.main import app
from app.modules.auth.enums import UserRole
from app.modules.auth.session_service import SessionService
from app.modules.settings.hr import EmployeeMembership
from app.modules.settings.repositories import RoleConflict
from app.modules.settings.scopes import ResourceScope
from test_rbac import AUTH, REPORTS, SETTINGS, assign, context, roles, tokens_for, user, write_grants


def replace_roles(client, headers, target, role_ids, *, platform=False):
    prefix = f"{SETTINGS}/tenants/{target.tenant_id}" if platform else SETTINGS
    return client.put(f"{prefix}/users/{target.id}/role", headers=headers,
                      json={"role_ids": [str(role_id) for role_id in role_ids]})


def custom_role(client, headers, name):
    response = client.post(f"{SETTINGS}/roles", headers=headers, json={"name": name})
    assert response.status_code == 201
    return response.json()["data"]


def test_multi_role_union_keeps_scopes_independent_and_revokes_only_on_changes(context):
    client, platform, admin, tenant, service, hr, permission, records = context
    actor = user(tenant)
    repository = app.state.user_repository
    repository._role_assignments.pop(actor.id)
    legacy_snapshot = repository.get_by_id(actor.id, tenant)
    assert legacy_snapshot.id == actor.id and legacy_snapshot.role_codes == {"employee"}
    old_headers, old_refresh = tokens_for(legacy_snapshot)
    pending = app.state.mfa_challenge_repository.create(actor.id, tenant, "verification", 5)
    defaults = roles(client, admin)
    assert client.get(f"{AUTH}/me", headers=old_headers).json()["data"]["roles"] == ["employee"]
    custom = custom_role(client, admin, "Department Reader")
    role_set = [defaults["manager"], custom["id"]]
    assert write_grants(client, admin, defaults["manager"], (permission, "team")).status_code == 200
    assert write_grants(client, admin, custom["id"], (permission, "department")).status_code == 200

    for invalid in ({"role_ids": []}, {"role_ids": [role_set[0], role_set[0]]},
                    {"role_id": role_set[0], "role_ids": role_set}):
        assert client.put(f"{SETTINGS}/users/{actor.id}/role", headers=admin, json=invalid).status_code == 422
    assert replace_roles(client, admin, actor, role_set).status_code == 200
    assert client.get(f"{AUTH}/me", headers=old_headers).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=old_refresh).status_code == 401
    assert app.state.mfa_challenge_repository.get_active(pending.id) is None
    assert assign(client, admin, actor, defaults["manager"]).status_code == 409
    assert client.delete(f"{SETTINGS}/roles/{custom['id']}", headers=admin).status_code == 409
    events = app.state.audit_service.list_events(tenant)
    assert {event.outcome for event in events if event.action == "settings.assign_user_role"
            and event.target_id == actor.id} == {"success", "failure"}

    actor_employee, team_member, department_member, unrelated = [uuid4() for _ in range(4)]
    team, department = uuid4(), uuid4()
    for employee, teams, departments in (
        (actor_employee, {team}, {department}), (team_member, {team}, set()),
        (department_member, set(), {department}), (unrelated, set(), set()),
    ):
        hr.memberships[(tenant, employee)] = EmployeeMembership(
            tenant_id=tenant, employee_id=employee, active=True,
            team_ids=frozenset(teams), department_ids=frozenset(departments),
        )
    service.link_employee(tenant, actor.id, actor_employee)
    actor = app.state.user_repository.get_by_id(actor.id, tenant)
    headers, _ = tokens_for(actor)
    assert client.get(f"{AUTH}/me", headers=headers).json()["data"]["roles"] == sorted(
        ["manager", custom["code"]],
    )
    records.extend(ResourceScope(tenant_id=tenant, employee_id=employee)
                   for employee in (team_member, department_member, unrelated))
    records.append(ResourceScope(tenant_id=uuid4(), employee_id=team_member))
    assert client.get(REPORTS, headers=headers).json()["count"] == 2
    assert client.get(f"{REPORTS}/0", headers=headers).status_code == 200
    assert client.get(f"{REPORTS}/1", headers=headers).status_code == 200
    assert client.get(f"{REPORTS}/2", headers=headers).status_code == 403
    assert client.get(f"{REPORTS}/3", headers=headers).status_code == 403

    assert replace_roles(client, admin, actor, list(reversed(role_set))).status_code == 200
    assert write_grants(client, admin, custom["id"]).status_code == 200
    assert client.get(REPORTS, headers=headers).json()["count"] == 1
    assignment = client.get(PLANS_PATH, headers=platform).json()["data"][0]
    assert client.patch(f"{PLANS_PATH}/{assignment['id']}", headers=platform,
                        json={"module_ids": []}).status_code == 200
    assert client.get(REPORTS, headers=headers).status_code == 403


PLANS_PATH = "/api/v1/subscription-plans"


def test_protected_multi_role_admin_changes_require_platform_and_preserve_last_admin(context):
    client, platform, admin, tenant, service, _, _, _ = context
    first = app.state.user_repository.get_by_email("owner@example.com")
    second = user(tenant)
    ids = roles(client, admin)
    multi = [ids["manager"], ids["company_admin"]]
    assert replace_roles(client, admin, second, multi).status_code == 403
    assert replace_roles(client, admin, first, [ids["employee"]]).status_code == 403
    assert replace_roles(client, platform, first, [ids["employee"]], platform=True).status_code == 409
    assert replace_roles(client, platform, second, multi, platform=True).status_code == 200
    second = app.state.user_repository.get_by_id(second.id, tenant)
    second_headers, _ = tokens_for(second)
    assert client.get(f"{SETTINGS}/roles", headers=second_headers).status_code == 200
    assert client.get(f"{AUTH}/me", headers=second_headers).json()["data"]["role"] == "company_admin"
    assert replace_roles(client, admin, second, [ids["company_admin"], ids["employee"]]).status_code == 403
    assert replace_roles(client, platform, first, [ids["employee"], ids["hr"]], platform=True).status_code == 200
    assert client.get(f"{AUTH}/me", headers=admin).status_code == 401
    assert replace_roles(client, platform, second, [ids["manager"]], platform=True).status_code == 409
    platform_actor = app.state.user_repository.get_by_email(str(get_settings().SUPER_ADMIN_EMAIL))
    with pytest.raises(ValueError):
        service.users.assign_roles(None, platform_actor.id, frozenset({UserRole.EMPLOYEE}))
    assert client.get(f"{AUTH}/me", headers=platform).json()["data"]["roles"] == ["super_admin"]
    with pytest.raises(ValueError, match="MFA required"):
        SessionService(app.state.session_repository, get_settings()).create_session(user(tenant, mfa=False))


def test_delegation_compares_complete_role_sets_and_serializes_custom_role_deletion(context):
    client, _, admin, tenant, service, _, permission, _ = context
    ids = roles(client, admin)
    assert write_grants(client, admin, ids["employee"]).status_code == 200
    custom = custom_role(client, admin, "Delegate Department")
    assert write_grants(client, admin, ids["hr"], (permission, "company")).status_code == 200
    assert write_grants(client, admin, ids["manager"], (permission, "team")).status_code == 200
    assert write_grants(client, admin, custom["id"], (permission, "department")).status_code == 200
    delegate, target = user(tenant), user(tenant)
    authorized_roles = [ids["manager"], custom["id"]]
    assert replace_roles(client, admin, delegate, authorized_roles).status_code == 200
    assert client.put(f"{SETTINGS}/users/{delegate.id}/role-assignment-authority",
                      headers=admin, json={"enabled": True}).status_code == 200
    delegate_headers, _ = tokens_for(app.state.user_repository.get_by_id(delegate.id, tenant))
    assert replace_roles(client, delegate_headers, target, [ids["hr"], ids["manager"]]).status_code == 403
    assert replace_roles(client, delegate_headers, target, [*authorized_roles]).status_code == 200
    assert replace_roles(client, admin, target, [ids["hr"], ids["employee"]]).status_code == 200
    assert replace_roles(client, delegate_headers, target, [ids["employee"]]).status_code == 403
    assert client.put(f"{SETTINGS}/users/{target.id}/role-assignment-authority",
                      headers=delegate_headers, json={"enabled": True}).status_code == 403

    foreign_role = service.roles.list(uuid4())[0]
    assert replace_roles(client, admin, target, [ids["manager"], foreign_role.id]).status_code == 404
    assert app.state.user_repository.get_by_id(target.id, tenant).role_codes == {"hr", "employee"}

    race = service.roles.create(tenant, "Concurrent secondary role")
    actor = app.state.user_repository.get_by_email("owner@example.com")
    barrier = Barrier(2)

    def attempt(operation, *args):
        barrier.wait(timeout=5)
        try:
            operation(*args)
        except (RoleConflict, LookupError):
            return False
        return True

    with ThreadPoolExecutor(max_workers=2) as workers:
        assignment = workers.submit(attempt, service.assign_roles, actor, tenant, target.id,
                                    [UUID(ids["employee"]), race.id])
        deletion = workers.submit(attempt, service.delete_role, tenant, race.id)
        assigned, deleted = assignment.result(), deletion.result()
    assert assigned != deleted
    assert (race.code in service.users.get_by_id(target.id, tenant).role_codes) == assigned
    assert (service.roles.find_by_code(tenant, race.code) is not None) == assigned
