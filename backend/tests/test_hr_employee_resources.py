from uuid import UUID, uuid4

from app.main import app
from app.modules.auth.enums import UserRole
from app.modules.settings.models import DataScope
from test_hr_api import API, create_employee, hr_company, linked_actor
from test_rbac import tokens_for
from test_resources_inventory import RESOURCES, enable_resources, resource_body
from test_tenants import PLANS, onboard, platform, register, registration


def _issue(client, admin, employee, tag):
    resource = client.post(RESOURCES, headers=admin, json=resource_body(tag))
    assert resource.status_code == 201
    resource_id = resource.json()["data"]["id"]
    issued = client.post(f"{RESOURCES}/{resource_id}/allocations", headers=admin,
                         json={"assigneeType": "Employee", "assigneeId": employee})
    assert issued.status_code == 201
    return issued.json()["data"]["id"]


def test_hr_employee_resources_authorization_inactive_and_tenant_isolation(hr_company):
    client, platform_headers, admin, tenant, plan = hr_company
    enable_resources(client, platform_headers, plan)
    employee = create_employee(client, admin, "VIEW-EMP")
    hr_employee = create_employee(client, admin, "VIEW-HR")
    manager_employee = create_employee(client, admin, "VIEW-MAN")
    hr, _ = tokens_for(linked_actor(tenant, hr_employee, UserRole.HR))
    manager, _ = tokens_for(linked_actor(tenant, manager_employee, UserRole.MANAGER))
    ordinary, _ = tokens_for(linked_actor(tenant, employee, UserRole.EMPLOYEE))
    active = _issue(client, admin, employee, "VIEW-ACTIVE")
    returned = _issue(client, admin, employee, "VIEW-RETURNED")
    assert client.post(f"{API}/allocations/{returned}/return", headers=admin, json={}).status_code == 200
    url = f"{API}/employees/{employee}/resources"
    for headers in (admin, hr):
        response = client.get(url, headers=headers)
        assert response.status_code == 200
        assert [row["id"] for row in response.json()["data"]] == [active]
    assert client.get(url, headers=manager).status_code == 403
    assert client.get(url, headers=ordinary).status_code == 403
    assert client.get(f"{API}/employees/{uuid4()}/resources", headers=admin).status_code == 404
    assert client.patch(f"{API}/employees/{employee}/status", headers=admin,
                        json={"employmentStatus": "Inactive"}).status_code == 200
    assert [row["id"] for row in client.get(url, headers=admin).json()["data"]] == [active]
    assert [row["id"] for row in client.get(url, headers=hr).json()["data"]] == [active]

    other = register(client, platform_headers, registration(plan, "view-other@example.com"))
    other_admin, _ = onboard(client, platform_headers, other, "view-other@example.com", check_replay=False)
    assert client.get(url, headers=other_admin).status_code == 404
    assert client.get(f"{API}/employees/{employee}/resources", headers=platform_headers).status_code == 403


def test_employee_resources_requires_both_entitlements_and_independent_scopes(hr_company):
    client, platform_headers, admin, tenant, plan = hr_company
    resources_module = enable_resources(client, platform_headers, plan)
    employee = create_employee(client, admin, "SCOPE-TARGET")
    manager_employee = create_employee(client, admin, "SCOPE-MAN")
    manager, _ = tokens_for(linked_actor(tenant, manager_employee, UserRole.MANAGER))
    _issue(client, admin, employee, "SCOPE-ASSET")
    url = f"{API}/employees/{employee}/resources"
    manager_role = app.state.settings_service.roles.find_by_code(tenant, UserRole.MANAGER)
    grants = app.state.settings_service.grants(tenant, UserRole.MANAGER)
    allocation_permission = app.state.settings_service.permissions.get(("resources", "allocation", "read"))
    app.state.settings_service.roles.replace_grants(
        tenant, manager_role.id, grants | {allocation_permission.id: DataScope.COMPANY})
    assert client.get(url, headers=manager).status_code == 403  # HR Team scope still denies.

    department = client.post(f"{API}/departments", headers=admin, json={"name": "View department"})
    assert department.status_code == 201
    department_id = department.json()["data"]["id"]
    team = client.post(f"{API}/teams", headers=admin,
                       json={"name": "View team", "departmentId": department_id})
    assert team.status_code == 201
    team_id = team.json()["data"]["id"]
    for member in (employee, manager_employee):
        assert client.patch(f"{API}/employees/{member}/department", headers=admin,
                            json={"departmentId": department_id}).status_code == 200
    assert client.post(f"{API}/teams/{team_id}/employees", headers=admin,
                       json={"employeeIds": [employee, manager_employee]}).status_code == 200
    assert client.get(url, headers=manager).status_code == 200
    employee_read_permission = app.state.settings_service.permissions.get(("hr", "employee", "read"))
    app.state.settings_service.roles.replace_grants(
        tenant, manager_role.id,
        {key: scope for key, scope in (grants | {allocation_permission.id: DataScope.COMPANY}).items()
         if key != employee_read_permission.id},
    )
    denied = client.get(url, headers=manager)
    assert denied.status_code == 403 and "data" not in denied.json()
    app.state.settings_service.roles.replace_grants(
        tenant, manager_role.id, grants | {allocation_permission.id: DataScope.COMPANY})

    modules = next(row["module_ids"] for row in client.get(PLANS, headers=platform_headers).json()["data"]
                   if row["id"] == plan)
    assert client.patch(f"{PLANS}/{plan}", headers=platform_headers,
                        json={"module_ids": [mid for mid in modules if mid != resources_module]}).status_code == 200
    assert client.get(url, headers=admin).status_code == 403
    assert client.get(url, headers=manager).status_code == 403
    assert client.patch(f"{PLANS}/{plan}", headers=platform_headers,
                        json={"module_ids": [mid for mid in modules if mid == resources_module]}).status_code == 200
    assert client.get(url, headers=admin).status_code == 403  # HR entitlement is also required.
