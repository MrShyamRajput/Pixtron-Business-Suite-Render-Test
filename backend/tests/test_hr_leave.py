from app.main import app
from app.modules.auth.enums import UserRole
from test_hr_api import API, DEPARTMENTS, create_employee, created, hr_company, linked_actor
from test_rbac import tokens_for
from test_tenants import PLANS, onboard, platform, register, registration


LEAVES = API + "/leaves"
HOLIDAYS = API + "/holiday-calendar"


def request_leave(client, headers, employee, start="2026-12-16", end="2026-12-17"):
    return client.post(LEAVES, headers=headers, json={"employeeId": employee, "leaveType": "Annual",
                                                  "startDate": start, "endDate": end})


def test_leave_manager_approval_pending_only_cancellation_and_balance(hr_company):
    client, _, admin, tenant, _ = hr_company
    department = created(client.post(DEPARTMENTS, headers=admin, json={"name": "Engineering"}))
    manager_id = create_employee(client, admin, "LV-MAN", departmentId=department)
    worker_id = create_employee(client, admin, "LV-WRK", departmentId=department,
                                reportingManagerId=manager_id)
    outsider_id = create_employee(client, admin, "LV-OUT")
    assert client.patch(f"{DEPARTMENTS}/{department}/manager", headers=admin,
                        json={"managerId": manager_id}).status_code == 200
    manager, _ = tokens_for(linked_actor(tenant, manager_id, UserRole.MANAGER))
    worker, _ = tokens_for(linked_actor(tenant, worker_id, UserRole.EMPLOYEE))
    outsider, _ = tokens_for(linked_actor(tenant, outsider_id, UserRole.EMPLOYEE))
    assert request_leave(client, worker, outsider_id).status_code == 403
    leave = request_leave(client, worker, worker_id)
    assert leave.status_code == 201
    leave_id = leave.json()["data"]["id"]
    assert request_leave(client, worker, worker_id).status_code == 409
    assert client.patch(f"{LEAVES}/{leave_id}/approve", headers=worker, json={}).status_code == 403
    assert client.patch(f"{LEAVES}/{leave_id}/approve", headers=admin, json={}).status_code == 403
    assert client.patch(f"{LEAVES}/{leave_id}/approve", headers=manager, json={}).status_code == 200
    assert client.post(f"{LEAVES}/{leave_id}/cancel", headers=worker).status_code == 422
    assert client.get(f"{LEAVES}/balance/{worker_id}?leaveType=Annual", headers=worker).json()["data"]["usedDays"] == "2"
    assert client.get(LEAVES, headers=worker).json()["data"]["total"] == 1
    assert client.get(LEAVES, headers=outsider).json()["data"]["total"] == 0
    assert client.get(f"{LEAVES}/reports", headers=worker).json()["data"]["total"] == 1
    assert client.get(f"{LEAVES}/{leave_id}", headers=outsider).status_code == 403
    events = [event for event in app.state.audit_service.list_events(tenant) if event.feature == "leave"]
    assert {"success", "failure"} <= {event.outcome for event in events}
    assert all(set(event.metadata) <= {"http_status"} for event in events)


def test_holiday_manager_scope_and_attendance_annotation(hr_company):
    client, _, admin, tenant, _ = hr_company
    department = created(client.post(DEPARTMENTS, headers=admin, json={"name": "Ops"}))
    manager_id = create_employee(client, admin, "HD-MAN", departmentId=department)
    worker_id = create_employee(client, admin, "HD-WRK", departmentId=department)
    assert client.patch(f"{DEPARTMENTS}/{department}/manager", headers=admin,
                        json={"managerId": manager_id}).status_code == 200
    manager, _ = tokens_for(linked_actor(tenant, manager_id, UserRole.MANAGER))
    worker, _ = tokens_for(linked_actor(tenant, worker_id, UserRole.EMPLOYEE))
    company_holiday = created(client.post(HOLIDAYS, headers=admin,
                                           json={"name": "Company", "holidayDate": "2026-12-14"}))
    assert client.post(HOLIDAYS, headers=manager,
                       json={"name": "Bad", "holidayDate": "2026-12-15"}).status_code == 403
    department_holiday = created(client.post(HOLIDAYS, headers=manager,
                                              json={"name": "Department", "holidayDate": "2026-12-14",
                                                    "departmentId": department}))
    assert len(client.get(HOLIDAYS, headers=worker).json()["data"]) == 2
    assert client.post(HOLIDAYS, headers=manager,
                       json={"name": "Duplicate", "holidayDate": "2026-12-14",
                             "departmentId": department}).status_code == 409
    punched = client.post(API + "/attendance/check-in", headers=worker,
                          json={"employeeId": worker_id, "occurredAt": "2026-12-14T09:00:00Z"})
    assert punched.status_code == 201 and punched.json()["data"]["holidayName"] == "Department"
    assert client.patch(f"{HOLIDAYS}/{department_holiday}", headers=manager,
                        json={"name": "Updated"}).status_code == 200
    assert client.delete(f"{HOLIDAYS}/{company_holiday}", headers=manager).status_code == 403
    assert client.delete(f"{HOLIDAYS}/{department_holiday}", headers=manager).status_code == 200


def test_leave_cross_tenant_and_entitlement(hr_company):
    client, super_admin, admin, tenant, plan = hr_company
    employee_id = create_employee(client, admin, "LV-TEN")
    leave_id = request_leave(client, admin, employee_id).json()["data"]["id"]
    other = register(client, super_admin, registration(plan, "leave-other@example.com"))
    other_admin, _ = onboard(client, super_admin, other, "leave-other@example.com", check_replay=False)
    assert client.get(f"{LEAVES}/{leave_id}", headers=other_admin).status_code == 404
    assert client.get(LEAVES, headers=other_admin).json()["data"]["total"] == 0
    assert client.patch(f"{PLANS}/{plan}", headers=super_admin, json={"module_ids": []}).status_code == 200
    assert client.get(LEAVES, headers=admin).status_code == 403
    assert client.get(HOLIDAYS, headers=admin).status_code == 403
