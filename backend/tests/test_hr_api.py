from uuid import UUID

import pytest

from app.main import app
from app.modules.auth.enums import UserRole, UserStatus
from app.core.security import hash_password
from test_rbac import assign, roles, tokens_for, user, write_grants
from test_tenants import AUTH, PASSWORD, PLANS, onboard, platform, register, registration


API = "/api/v1"
EMPLOYEES = API + "/employees"
DEPARTMENTS = API + "/departments"
TEAMS = API + "/teams"


def created(response):
    assert response.status_code == 201
    return response.json()["data"]["id"]


@pytest.fixture
def hr_company(platform):
    client, super_admin, plan = platform
    module = next(row["id"] for row in client.get(API + "/module-registry", headers=super_admin).json()["data"]
                  if row["code"] == "hr")
    assert client.patch(f"{PLANS}/{plan}", headers=super_admin, json={"module_ids": [module]}).status_code == 200
    company = register(client, super_admin, registration(plan))
    admin, identity = onboard(client, super_admin, company)
    return client, super_admin, admin, UUID(identity["tenant_id"]), plan


def create_employee(client, admin, code, **fields):
    return created(client.post(EMPLOYEES, headers=admin, json={
        "employeeCode": code, "firstName": "Fixture", "lastName": code,
        "email": f"{code.lower()}@example.com", "notes": "Private fixture note",
        **fields,
    }))


def linked_actor(tenant, employee_id, role, *, password_hash=None):
    actor = user(tenant, role, password_hash=password_hash)
    app.state.user_repository.link_employee(tenant, actor.id, UUID(employee_id))
    return app.state.user_repository.get_by_id(actor.id, tenant)


def test_directory_scope_rosters_and_live_entitlement(hr_company):
    client, super_admin, admin, tenant, plan = hr_company
    assert client.get(EMPLOYEES, headers=super_admin).status_code == 403
    dept = created(client.post(DEPARTMENTS, headers=admin, json={"name": "Engineering"}))
    other_dept = created(client.post(DEPARTMENTS, headers=admin, json={"name": "Ops"}))
    team = created(client.post(TEAMS, headers=admin, json={"name": "Platform", "departmentId": dept}))
    manager = create_employee(client, admin, "MG", departmentId=dept)
    own = create_employee(client, admin, "TM", departmentId=dept)
    outsider = create_employee(client, admin, "EX", departmentId=other_dept)
    assert client.patch(f"{DEPARTMENTS}/{other_dept}/manager", headers=admin, json={"managerId": manager}).status_code == 200
    assert client.post(f"{TEAMS}/{team}/employees", headers=admin, json={"employeeIds": [manager, own]}).status_code == 200

    actor = linked_actor(tenant, manager, UserRole.MANAGER)
    manager_headers, _ = tokens_for(actor)
    employee_headers, _ = tokens_for(linked_actor(tenant, own, UserRole.EMPLOYEE))
    data = client.get(EMPLOYEES + "?limit=1", headers=manager_headers).json()["data"]
    assert data["total"] == 2 and len(data["items"]) == 1
    assert "notes" not in data["items"][0] and "authUserId" not in data["items"][0]
    assert client.get(f"{DEPARTMENTS}/{other_dept}", headers=manager_headers).status_code == 403
    assert client.get(f"{EMPLOYEES}/{outsider}", headers=manager_headers).status_code == 403
    assert client.get(f"{EMPLOYEES}/{own}", headers=employee_headers).status_code == 200
    assert client.get(f"{EMPLOYEES}/{manager}", headers=employee_headers).status_code == 403
    assert client.get(TEAMS, headers=employee_headers).status_code == 403
    assert client.get(TEAMS, headers=manager_headers).json()["data"]["total"] == 1
    assert len(client.get(f"{DEPARTMENTS}/{dept}/employees", headers=manager_headers).json()["data"]) == 2

    hr_headers, _ = tokens_for(linked_actor(tenant, outsider, UserRole.HR))
    assert client.get(EMPLOYEES, headers=hr_headers).json()["data"]["total"] == 3
    assert client.delete(f"{TEAMS}/{team}/employees/{manager}", headers=admin).status_code == 200
    assert client.get(EMPLOYEES, headers=manager_headers).json()["data"]["total"] == 0
    assert client.get(f"{DEPARTMENTS}/{dept}", headers=manager_headers).status_code == 200
    assert client.patch(f"{PLANS}/{plan}", headers=super_admin, json={"module_ids": []}).status_code == 200
    assert client.get(EMPLOYEES, headers=admin).status_code == 403
    assert client.get(f"{AUTH}/me", headers=admin).status_code == 200


def test_write_guards_scope_union_tenant_boundaries_and_audit(hr_company):
    client, super_admin, admin, tenant, plan = hr_company
    dept = created(client.post(DEPARTMENTS, headers=admin, json={"name": "HR"}))
    first = create_employee(client, admin, "FIRST", departmentId=dept)
    second = create_employee(client, admin, "SECOND", departmentId=dept, reportingManagerId=first)
    assert client.patch(f"{EMPLOYEES}/{first}", headers=admin, json={"reportingManagerId": second}).status_code == 422
    assert client.patch(f"{EMPLOYEES}/{first}", headers=admin, json={"authUserId": str(tenant)}).status_code == 422
    assert client.patch(f"{EMPLOYEES}/{first}", headers=admin, json={"firstName": None}).status_code == 422
    assert client.delete(f"{DEPARTMENTS}/{dept}", headers=admin).status_code == 409

    second_company = register(client, super_admin, registration(plan, "second@example.com"))
    other_admin, _ = onboard(client, super_admin, second_company, "second@example.com", check_replay=False)
    assert client.get(f"{EMPLOYEES}/{first}", headers=other_admin).status_code == 404
    assert client.get(EMPLOYEES, headers=other_admin).json()["data"]["total"] == 0
    assert client.patch(f"{EMPLOYEES}/{first}", headers=other_admin, json={"firstName": "Other"}).status_code == 404

    target = linked_actor(tenant, first, UserRole.EMPLOYEE)
    role = created(client.post(API + "/settings/roles", headers=admin, json={"name": "Department Editor"}))
    registry = app.state.settings_service.permissions
    read = registry.get(("hr", "employee", "read"))
    update = registry.get(("hr", "employee", "update"))
    assert write_grants(client, admin, role, (read, "department"), (update, "company")).status_code == 200
    role_map = roles(client, admin)
    assert client.put(f"{API}/settings/users/{target.id}/role", headers=admin, json={
        "role_ids": [role_map["employee"], role],
    }).status_code == 200
    headers, _ = tokens_for(app.state.user_repository.get_by_id(target.id, tenant))
    assert client.get(f"{EMPLOYEES}/{second}", headers=headers).status_code == 200
    assert client.patch(f"{EMPLOYEES}/{second}", headers=headers, json={"designation": "Analyst"}).status_code == 200
    for forbidden in ({"employmentStatus": "Inactive"}, {"reportingManagerId": None}, {"departmentId": None}):
        assert client.patch(f"{EMPLOYEES}/{second}", headers=headers, json=forbidden).status_code == 403
    assert write_grants(client, admin, role, (update, "company")).status_code == 200
    assert client.get(f"{EMPLOYEES}/{first}", headers=headers).status_code == 200
    assert client.get(f"{EMPLOYEES}/{second}", headers=headers).status_code == 403
    events = app.state.audit_service.list_events(tenant)
    updates = [event for event in events if event.action == "hr.update_employee" and event.resource_id == UUID(second)]
    assert {"success", "failure"} <= {event.outcome for event in updates}
    assert all(set(event.metadata) <= {"http_status"} for event in updates)


@pytest.mark.parametrize("operation", ["status", "update", "archive"])
def test_employee_offboarding_revokes_authentication(hr_company, operation):
    client, _, admin, tenant, _ = hr_company
    employee = create_employee(client, admin, "OFF")
    actor = linked_actor(tenant, employee, UserRole.EMPLOYEE, password_hash=hash_password(PASSWORD))
    headers, refresh = tokens_for(actor)
    challenge = app.state.mfa_challenge_repository.create(
        user_id=actor.id, tenant_id=tenant, purpose="verification", expire_minutes=5,
    )
    token = app.state.action_token_repository.issue(actor.id, tenant, "password_reset", 15)
    assert client.post(f"{AUTH}/login", json={"email": actor.email, "password": PASSWORD}).status_code == 401
    path = f"{EMPLOYEES}/{employee}"
    if operation == "archive":
        response = client.delete(path, headers=admin)
    else:
        response = client.patch(path + ("/status" if operation == "status" else ""), headers=admin,
                                json={"employmentStatus": "Terminated" if operation == "status" else "Inactive"})
    assert response.status_code == 200
    assert app.state.user_repository.get_by_id(actor.id, tenant).status == UserStatus.INACTIVE
    assert client.get(f"{AUTH}/me", headers=headers).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    assert client.post(f"{AUTH}/login", json={"email": actor.email, "password": PASSWORD}).status_code == 401
    assert client.post(f"{AUTH}/mfa/verify", json={"challenge_id": str(challenge.id), "code": "123456"}).status_code == 401
    assert app.state.action_token_repository.consume(token, "password_reset") is None
    if operation != "archive":
        assert client.patch(path + "/status", headers=admin, json={"employmentStatus": "On Leave"}).status_code == 200
        assert app.state.user_repository.get_by_id(actor.id, tenant).status == UserStatus.INACTIVE


def test_batch_one_openapi_excludes_deferred_routes(hr_company):
    client, _, admin, tenant, _ = hr_company
    employee = create_employee(client, admin, "DOC")
    schema = client.get("/openapi.json").json()
    paths = schema["paths"]
    assert {"get", "post"} <= paths[EMPLOYEES].keys()
    assert "patch" in paths[EMPLOYEES + "/{employee_id}/status"]
    assert "authUserId" not in schema["components"]["schemas"]["EmployeeCreate"]["properties"]
    assert "post" in paths[API + "/attendance/check-in"]
    assert "post" in paths[API + "/leaves"]
    assert "post" in paths[API + "/payroll/run"]
    assert not any(path.endswith(("/documents", "/history"))
                   for path in paths if path.startswith(EMPLOYEES))
    assert set(paths[EMPLOYEES + "/{employee_id}/resources"]) == {"get"}
    assert set(paths[EMPLOYEES + "/{employee_id}/mailbox-verification"]) == {"post", "delete"}
    assert "post" in paths[API + "/hr/mailbox-verification/confirm"]
    membership = app.state.settings_service.hr.get_membership(tenant, UUID(employee))
    assert membership.active and membership.login_email is None
    role_id = roles(client, admin)["employee"]
    response = client.post(API + "/settings/employee-accounts", headers=admin, json={
        "employee_id": employee, "name": "Fixture", "email": "doc@example.com", "role_ids": [role_id],
    })
    assert response.status_code == 403


def test_offboarding_last_company_admin_blocks_session_and_allows_replacement(hr_company):
    client, super_admin, admin, tenant, _ = hr_company
    original = app.state.user_repository.get_by_email("owner@example.com")
    original_employee = create_employee(client, admin, "ADMIN")
    app.state.user_repository.link_employee(tenant, original.id, UUID(original_employee))
    hr_employee = create_employee(client, admin, "HR")
    replacement = linked_actor(tenant, hr_employee, UserRole.HR)
    hr_headers, _ = tokens_for(replacement)
    company_admin_role = roles(client, admin)["company_admin"]
    response = client.patch(f"{EMPLOYEES}/{original_employee}/status", headers=hr_headers,
                            json={"employmentStatus": "Inactive"})
    assert response.status_code == 200
    assert client.get(f"{AUTH}/me", headers=admin).status_code == 401
    assert app.state.user_repository.get_by_id(original.id, tenant).status == UserStatus.INACTIVE
    assert assign(client, super_admin, replacement, company_admin_role, tenant).status_code == 200
    assert app.state.user_repository.get_by_id(replacement.id, tenant).has_role(UserRole.COMPANY_ADMIN)

