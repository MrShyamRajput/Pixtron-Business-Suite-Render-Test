from uuid import UUID

from fastapi import HTTPException, Request

from app.modules.hr.employees.schemas import EmploymentStatus


def _employee(request: Request, tenant_id: UUID, employee_id: UUID):
    store = request.app.state.hr_repository.find_tenant(tenant_id)
    employee = store.get_employee(employee_id) if store else None
    if employee is None or employee.archived or employee.employmentStatus != EmploymentStatus.ACTIVE:
        raise HTTPException(422, "Active employee in this company required")
    return store, employee


def eligible_employees(request: Request, tenant_id: UUID, department_name: str) -> list[dict]:
    store = request.app.state.hr_repository.find_tenant(tenant_id)
    if store is None:
        return []
    departments = {row.id for row in store.departments()
                   if not row.archived and row.name.strip().casefold() == department_name}
    return [
        {"id": row.id, "name": f"{row.firstName} {row.lastName}"}
        for row in store.employees()
        if not row.archived and row.employmentStatus == EmploymentStatus.ACTIVE
        and (department_name == "all" or row.departmentId in departments)
    ]


def validate_lead_assignments(request: Request, tenant_id: UUID, lead) -> None:
    for field, department_name in (("salesAssigneeId", "sales"),
                                   ("technicalAssigneeId", "technical")):
        employee_id = getattr(lead, field, None)
        if employee_id is None:
            # Assignments can be completed after lead creation. Any supplied
            # employee must still be active, tenant-local, and in the right HR department.
            continue
        store, employee = _employee(request, tenant_id, employee_id)
        department = store.get_department(employee.departmentId) if employee.departmentId else None
        if department is None or department.archived or department.name.strip().casefold() != department_name:
            raise HTTPException(422, f"{field} must be an active {department_name} employee")
    referred_id = getattr(lead, "referredByEmployeeId", None)
    external = getattr(lead, "externalReferral", None)
    if referred_id is not None and external:
        raise HTTPException(422, "Choose an internal or external referral")
    if referred_id is not None:
        _employee(request, tenant_id, referred_id)
