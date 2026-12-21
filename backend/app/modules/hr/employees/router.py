from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request

from app.modules.hr.dependencies import Actor, HRMutationRoute, hr_operation
from app.modules.hr.service import HRService
from datetime import date

from app.modules.hr.employees.schemas import (
    DepartmentAssignment, DesignationUpdate, EmployeeCreate, EmployeeRecord, EmployeeUpdate, EmploymentStatus,
    ManagerAssignment, StatusChange,
)
from app.modules.hr.schemas import HRPage, HRResponse
from app.modules.resources.allocation.schemas import AllocationRecord
from app.modules.resources.allocation.service import AllocationService
from app.modules.resources.repository import InMemoryAllocationRepository
from app.modules.settings.dependencies import resolve_permission
from app.modules.settings.scopes import ResourceScope

router = APIRouter(route_class=HRMutationRoute, tags=["HR Employees"])
EmployeeResponse = HRResponse[EmployeeRecord]
Page = Annotated[int, Query(ge=1)]
Limit = Annotated[int, Query(ge=1, le=100)]


@router.get("/employees", response_model=HRResponse[HRPage[EmployeeRecord]], response_model_exclude_unset=True)
@hr_operation
def list_employees(request: Request, actor: Actor, search: str | None = None,
                   departmentId: UUID | None = None, employmentStatus: EmploymentStatus | None = None,
                   page: Page = 1, limit: Limit = 10, employmentType: str | None = None,
                   designation: str | None = None, joiningFrom: date | None = None, joiningTo: date | None = None,
                   sortBy: Literal["lastName", "firstName", "employeeCode", "joiningDate", "designation"] = "lastName",
                   sortOrder: Literal["asc", "desc"] = "asc"):
    service = HRService(request, actor)
    access = service.permission("employee", "list")
    rows, total = service.list_employees(
        search, departmentId, employmentStatus, page, limit, employmentType, designation,
        joiningFrom, joiningTo, sortBy, sortOrder, visible=lambda row: service.visible("employee", access, row),
    )
    return service.page(rows, total, page, limit)


@router.post("/employees", status_code=201, response_model=EmployeeResponse, response_model_exclude_unset=True)
@hr_operation
def create_employee(request: Request, actor: Actor, payload: EmployeeCreate):
    service = HRService(request, actor)
    service.permission("employee", "create")
    return service.response(service.employee_write(payload), created=True)


@router.get("/employees/{employee_id}", response_model=EmployeeResponse, response_model_exclude_unset=True)
@hr_operation
def get_employee(request: Request, actor: Actor, employee_id: UUID):
    service = HRService(request, actor)
    return service.response(service.get("employee", employee_id))


@router.get("/employees/{employee_id}/resources",
            response_model=HRResponse[list[AllocationRecord]], response_model_exclude_unset=True)
@hr_operation
def get_employee_resources(request: Request, actor: Actor, employee_id: UUID):
    service = HRService(request, actor)
    employee_access = service.permission("employee", "read")
    allocation_access = resolve_permission(request, actor, ("resources", "allocation", "read"))
    allocation_access.require(ResourceScope(tenant_id=actor.tenant_id, employee_id=employee_id))
    employee = service._employee(employee_id)
    if not service.visible("employee", employee_access, employee):
        raise HTTPException(403, "Resource outside permitted scope")
    store = request.app.state.resources_repository.for_tenant(actor.tenant_id)
    rows = AllocationService(InMemoryAllocationRepository(store)).active_for_employee(employee_id)
    return service.response(rows)


@router.patch("/employees/{employee_id}", response_model=EmployeeResponse, response_model_exclude_unset=True)
@hr_operation
def update_employee(request: Request, actor: Actor, employee_id: UUID, payload: EmployeeUpdate):
    service = HRService(request, actor)
    service.get("employee", employee_id, "update")
    return service.response(service.employee_write(payload, employee_id))


@router.delete("/employees/{employee_id}", response_model=EmployeeResponse, response_model_exclude_unset=True)
@hr_operation
def archive_employee(request: Request, actor: Actor, employee_id: UUID):
    service = HRService(request, actor)
    service.get("employee", employee_id, "archive")
    return service.response(service.archive_and_revoke(employee_id))


@router.patch("/employees/{employee_id}/status", response_model=EmployeeResponse, response_model_exclude_unset=True)
@hr_operation
def set_employee_status(request: Request, actor: Actor, employee_id: UUID, payload: StatusChange):
    service = HRService(request, actor)
    service.get("employee", employee_id, "change_status")
    return service.response(service.employee_status(employee_id, payload.employmentStatus))


@router.patch("/employees/{employee_id}/department", response_model=EmployeeResponse, response_model_exclude_unset=True)
@hr_operation
def change_employee_departmentid(request: Request, actor: Actor, employee_id: UUID, payload: DepartmentAssignment):
    service = HRService(request, actor)
    service.get("employee", employee_id, "assign_department")
    return service.response(service.employee_write(EmployeeUpdate(departmentId=payload.departmentId), employee_id))


@router.patch("/employees/{employee_id}/reporting-manager", response_model=EmployeeResponse, response_model_exclude_unset=True)
@hr_operation
def change_employee_reportingmanagerid(request: Request, actor: Actor, employee_id: UUID, payload: ManagerAssignment):
    service = HRService(request, actor)
    service.get("employee", employee_id, "assign_manager")
    return service.response(service.employee_write(EmployeeUpdate(reportingManagerId=payload.reportingManagerId), employee_id))


@router.patch("/employees/{employee_id}/designation", response_model=EmployeeResponse, response_model_exclude_unset=True)
@hr_operation
def change_employee_designation(request: Request, actor: Actor, employee_id: UUID, payload: DesignationUpdate):
    service = HRService(request, actor)
    service.get("employee", employee_id, "update")
    return service.response(service.employee_write(EmployeeUpdate(designation=payload.designation), employee_id))

