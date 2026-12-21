from app.main import app
from app.modules.auth.enums import UserRole
from test_hr_api import API, DEPARTMENTS, EMPLOYEES, TEAMS, create_employee, created, hr_company, linked_actor
from test_rbac import tokens_for
from test_tenants import PLANS, onboard, platform, register, registration


ATTENDANCE = API + "/attendance"


def test_company_policy_snapshot_and_net_attendance(hr_company):
    client, _, admin, tenant, _ = hr_company
    employee_id = create_employee(client, admin, "AT-POLICY")
    worker, _ = tokens_for(linked_actor(tenant, employee_id, UserRole.EMPLOYEE))
    url = ATTENDANCE + "/policy"
    policy = dict(timezone="UTC+05:30", workingDays=[1, 2, 3, 4, 5],
                  officeStart="09:00", officeEnd="18:00", lateGraceMinutes=10,
                  fullDayMinutes=480, halfDayMinutes=240)
    assert client.put(url, headers=worker, json=policy).status_code == 403
    assert client.put(url, headers=admin, json=policy).status_code == 200
    checked_in = punch(client, worker, employee_id, at="2026-12-14T09:11:00+05:30")
    assert checked_in.status_code == 201
    assert checked_in.json()["data"]["isLate"] is True
    assert client.put(url, headers=admin, json={**policy, "fullDayMinutes": 400}).status_code == 200
    checkout = client.post(ATTENDANCE + "/check-out", headers=worker, json={
        "employeeId": employee_id, "occurredAt": "2026-12-14T17:11:00+05:30",
        "unpaidBreaks": [{"startAt": "2026-12-14T12:00:00+05:30", "endAt": "2026-12-14T13:00:00+05:30"}],
    })
    assert checkout.status_code == 200
    data = checkout.json()["data"]
    assert data["workedMinutes"] == 420 and data["dayClassification"] == "Half Day"


def punch(client, headers, employee, *, checkout=False, at=None):
    return client.post(ATTENDANCE + ("/check-out" if checkout else "/check-in"), headers=headers,
                       json={"employeeId": employee, "occurredAt": at or "2026-12-14T09:00:00+00:00"})


def test_attendance_capture_scopes_approval_and_audit(hr_company):
    client, _, admin, tenant, _ = hr_company
    department = created(client.post(DEPARTMENTS, headers=admin, json={"name": "Engineering"}))
    team = created(client.post(TEAMS, headers=admin, json={"name": "Platform", "departmentId": department}))
    manager_id = create_employee(client, admin, "AT-MAN", departmentId=department)
    worker_id = create_employee(client, admin, "AT-WRK", departmentId=department,
                                reportingManagerId=manager_id)
    outsider_id = create_employee(client, admin, "AT-OUT")
    assert client.post(f"{TEAMS}/{team}/employees", headers=admin,
                       json={"employeeIds": [manager_id, worker_id]}).status_code == 200
    assert client.patch(f"{DEPARTMENTS}/{department}/manager", headers=admin,
                        json={"managerId": manager_id}).status_code == 200
    manager, _ = tokens_for(linked_actor(tenant, manager_id, UserRole.MANAGER))
    worker, _ = tokens_for(linked_actor(tenant, worker_id, UserRole.EMPLOYEE))
    assert punch(client, worker, outsider_id).status_code == 403
    checked_in = punch(client, worker, worker_id)
    assert checked_in.status_code == 201
    attendance_id = checked_in.json()["data"]["id"]
    assert checked_in.json()["data"]["workDate"] == "2026-12-14"
    assert punch(client, worker, worker_id).status_code == 409
    assert punch(client, worker, worker_id, checkout=True,
                 at="2026-12-14T17:00:00+00:00").json()["data"]["workedMinutes"] == 480
    assert client.patch(f"{ATTENDANCE}/{attendance_id}/decision", headers=worker,
                        json={"decision": "approve"}).status_code == 403
    assert client.patch(f"{ATTENDANCE}/{attendance_id}/decision", headers=admin,
                        json={"decision": "approve"}).status_code == 403
    approved = client.patch(f"{ATTENDANCE}/{attendance_id}/decision", headers=manager,
                            json={"decision": "approve", "reason": "Reviewed"})
    assert approved.status_code == 200 and approved.json()["data"]["status"] == "Approved"
    assert client.get(ATTENDANCE, headers=worker).json()["data"]["total"] == 1
    assert client.get(ATTENDANCE, headers=manager).json()["data"]["total"] == 1
    assert client.get(f"{ATTENDANCE}/monthly-summary?employeeId={worker_id}&year=2026&month=12",
                      headers=worker).json()["data"]["daysPresent"] == 1
    assert client.get(f"{ATTENDANCE}/{attendance_id}", headers=worker).status_code == 200
    assert client.get(f"{ATTENDANCE}/{attendance_id}", headers=manager).status_code == 200
    assert client.get(f"{ATTENDANCE}?employeeId={outsider_id}", headers=worker).json()["data"]["total"] == 0
    correction = client.post(f"{ATTENDANCE}/{attendance_id}/correction-request", headers=worker,
                             json={"requestedCheckInAt": "2026-12-14T10:00:00+00:00",
                                   "reason": "Corrected punch"})
    assert correction.status_code == 200
    assert correction.json()["data"]["correctionStatus"] == "Pending"
    assert client.patch(f"{ATTENDANCE}/{attendance_id}/approve-correction", headers=admin,
                        json={"decision": "approve"}).status_code == 403
    decided = client.patch(f"{ATTENDANCE}/{attendance_id}/approve-correction", headers=manager,
                           json={"decision": "approve", "reason": "Verified punch"})
    assert decided.status_code == 200
    assert decided.json()["data"]["correctionStatus"] == "Approved"
    assert decided.json()["data"]["workedMinutes"] == 420
    assert decided.json()["data"]["decisionBy"] is not None
    events = [event for event in app.state.audit_service.list_events(tenant)
              if event.feature == "attendance"]
    assert {"success", "failure"} <= {event.outcome for event in events}
    assert all(set(event.metadata) <= {"http_status"} for event in events)


def test_attendance_correction_tenant_and_entitlement(hr_company):
    client, super_admin, admin, tenant, plan = hr_company
    employee_id = create_employee(client, admin, "AT-COR")
    employee, _ = tokens_for(linked_actor(tenant, employee_id, UserRole.EMPLOYEE))
    attendance_id = punch(client, employee, employee_id).json()["data"]["id"]
    assert punch(client, employee, employee_id, checkout=True,
                 at="2026-12-14T17:00:00+00:00").status_code == 200
    assert client.post(f"{ATTENDANCE}/{attendance_id}/correction-request", headers=employee,
                       json={"requestedCheckInAt": "2026-12-14T10:00:00+00:00", "reason": "Correction"}).status_code == 200
    assert client.post(f"{ATTENDANCE}/{attendance_id}/correction-request", headers=employee,
                       json={"requestedCheckInAt": "2026-12-14T10:30:00+00:00", "reason": "Again"}).status_code == 409
    assert client.patch(f"{ATTENDANCE}/{attendance_id}/approve-correction", headers=employee,
                        json={"decision": "approve"}).status_code == 403
    other = register(client, super_admin, registration(plan, "attendance-other@example.com"))
    other_admin, _ = onboard(client, super_admin, other, "attendance-other@example.com", check_replay=False)
    assert client.get(f"{ATTENDANCE}/{attendance_id}", headers=other_admin).status_code == 404
    assert client.patch(f"{PLANS}/{plan}", headers=super_admin, json={"module_ids": []}).status_code == 200
    assert client.get(ATTENDANCE, headers=employee).status_code == 403
    assert client.get(f"{ATTENDANCE}/{attendance_id}", headers=admin).status_code == 403


def test_attendance_requires_aware_time_and_authorizes_before_count(hr_company):
    client, _, admin, tenant, _ = hr_company
    employee_id = create_employee(client, admin, "AT-TIME")
    worker, _ = tokens_for(linked_actor(tenant, employee_id, UserRole.EMPLOYEE))
    assert punch(client, worker, employee_id, at="2026-12-14T09:00:00").status_code == 422
    response = punch(client, worker, employee_id, at="2026-12-14T23:30:00+05:30")
    assert response.status_code == 201 and response.json()["data"]["workDate"] == "2026-12-14"
    assert client.get(ATTENDANCE, headers=worker).json()["data"]["total"] == 1
    assert client.get(ATTENDANCE + "?fromDate=2026-12-15&toDate=2026-12-14", headers=worker).status_code == 422
