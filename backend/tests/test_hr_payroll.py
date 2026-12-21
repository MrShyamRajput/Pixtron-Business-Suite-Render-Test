from app.main import app
from app.modules.auth.enums import UserRole
from test_hr_api import API, DEPARTMENTS, create_employee, created, hr_company, linked_actor
from test_rbac import tokens_for
from test_tenants import PLANS, onboard, platform, register, registration


PAYROLL = API + "/payroll"


def structure(client, headers, employee):
    return client.post(PAYROLL + "/salary-structures", headers=headers, json={
        "employeeId": employee, "currency": "INR", "effectiveFrom": "2026-12-01",
        "components": [{"name": "Base", "kind": "earning", "amount": "3000.00"},
                       {"name": "Deduction", "kind": "deduction", "amount": "250.00"}],
    })


def test_payroll_authorized_separate_approver_finalizer_and_payslip(hr_company):
    client, _, admin, tenant, _ = hr_company
    department = created(client.post(DEPARTMENTS, headers=admin, json={"name": "Payroll"}))
    employee_id = create_employee(client, admin, "PY-WRK", departmentId=department)
    reviewer_id = create_employee(client, admin, "PY-HR", departmentId=department)
    manager_id = create_employee(client, admin, "PY-MGR", departmentId=department)
    employee, _ = tokens_for(linked_actor(tenant, employee_id, UserRole.EMPLOYEE))
    reviewer, _ = tokens_for(linked_actor(tenant, reviewer_id, UserRole.HR))
    manager, _ = tokens_for(linked_actor(tenant, manager_id, UserRole.MANAGER))
    assert structure(client, admin, employee_id).status_code == 201
    assert client.get(PAYROLL + "/salary-structures", headers=employee).status_code == 403
    run = client.post(PAYROLL + "/run", headers=admin,
                      json={"periodYear": 2026, "periodMonth": 12,
                            "employeeIds": [employee_id], "idempotencyKey": "payroll-case-1"})
    assert run.status_code == 201
    run_id = run.json()["data"]["id"]
    assert run.json()["data"]["totalNetPay"] == "2750.00"
    assert client.post(PAYROLL + "/run", headers=admin,
                       json={"periodYear": 2026, "periodMonth": 12,
                             "employeeIds": [employee_id], "idempotencyKey": "payroll-case-1"}).json()["data"]["id"] == run_id
    assert client.get(f"{PAYROLL}/{run_id}/payslip?employeeId={employee_id}", headers=employee).status_code == 422
    assert client.patch(f"{PAYROLL}/{run_id}/approve", headers=reviewer).status_code == 422
    assert client.patch(f"{PAYROLL}/{run_id}/submit-approval", headers=admin).status_code == 200
    assert client.patch(f"{PAYROLL}/{run_id}/approve", headers=admin).status_code == 403
    assert client.patch(f"{PAYROLL}/{run_id}/approve", headers=employee).status_code == 403
    assert client.patch(f"{PAYROLL}/{run_id}/approve", headers=reviewer).status_code == 200
    assert client.patch(f"{PAYROLL}/{run_id}/finalize", headers=reviewer).status_code == 403
    assert client.patch(f"{PAYROLL}/{run_id}/finalize", headers=admin).status_code == 200
    slip = client.get(f"{PAYROLL}/{run_id}/payslip?employeeId={employee_id}", headers=employee)
    assert slip.status_code == 200 and slip.json()["data"]["netPay"] == "2750.00"
    assert client.get(PAYROLL + "/reports", headers=manager).json()["data"][0]["line"]["employeeId"] == employee_id
    assert client.get(PAYROLL + "/reports", headers=employee).status_code == 403
    assert client.post(f"{PAYROLL}/{run_id}/payments", headers=admin, json={}).status_code == 404
    assert client.patch(f"{PAYROLL}/{run_id}/payment-status", headers=admin, json={}).status_code == 404
    events = [event for event in app.state.audit_service.list_events(tenant) if event.feature == "payroll"]
    assert {"success", "failure"} <= {event.outcome for event in events}
    assert all(set(event.metadata) <= {"http_status"} for event in events)


def test_payroll_included_employee_cannot_approve_and_tenant_isolation(hr_company):
    client, super_admin, admin, tenant, plan = hr_company
    employee_id = create_employee(client, admin, "PY-INC")
    reviewer_id = create_employee(client, admin, "PY-APP")
    reviewer, _ = tokens_for(linked_actor(tenant, reviewer_id, UserRole.HR))
    assert structure(client, admin, employee_id).status_code == 201
    assert structure(client, admin, reviewer_id).status_code == 201
    run = client.post(PAYROLL + "/run", headers=admin,
                      json={"periodYear": 2026, "periodMonth": 12,
                            "employeeIds": [employee_id, reviewer_id]})
    assert run.status_code == 201
    run_id = run.json()["data"]["id"]
    assert client.patch(f"{PAYROLL}/{run_id}/submit-approval", headers=admin).status_code == 200
    assert client.patch(f"{PAYROLL}/{run_id}/approve", headers=reviewer).status_code == 403
    other = register(client, super_admin, registration(plan, "payroll-other@example.com"))
    other_admin, _ = onboard(client, super_admin, other, "payroll-other@example.com", check_replay=False)
    assert client.patch(f"{PAYROLL}/{run_id}/approve", headers=other_admin).status_code == 404
    assert client.get(PAYROLL + "/reports", headers=other_admin).json()["data"] == []
    assert client.patch(f"{PLANS}/{plan}", headers=super_admin, json={"module_ids": []}).status_code == 200
    assert client.get(PAYROLL + "/reports", headers=admin).status_code == 403


def test_payroll_invalid_structure_and_duplicate_period(hr_company):
    client, _, admin, tenant, _ = hr_company
    employee_id = create_employee(client, admin, "PY-DUP")
    assert client.post(PAYROLL + "/run", headers=admin, json={
        "periodYear": 2026, "periodMonth": 12, "employeeIds": [employee_id],
    }).status_code == 422
    assert structure(client, admin, employee_id).status_code == 201
    assert structure(client, admin, employee_id).status_code == 409
    assert client.post(PAYROLL + "/run", headers=admin, json={
        "periodYear": 2026, "periodMonth": 12, "employeeIds": [employee_id],
    }).status_code == 201
    assert client.post(PAYROLL + "/run", headers=admin, json={
        "periodYear": 2026, "periodMonth": 12, "employeeIds": [employee_id],
    }).status_code == 409
