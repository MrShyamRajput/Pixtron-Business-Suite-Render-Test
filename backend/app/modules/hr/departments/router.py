from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Query, Request

from app.modules.hr.dependencies import Actor, HRMutationRoute, hr_operation
from app.modules.hr.service import HRService
from app.modules.hr.departments.schemas import (
    DepartmentCreate, DepartmentManagerAssignment, DepartmentRecord, DepartmentUpdate, EmployeeIds,
    TeamCreate, TeamRecord, TeamUpdate,
)
from app.modules.hr.employees.schemas import EmployeeRecord
from app.modules.hr.schemas import HRPage, HRResponse

router = APIRouter(route_class=HRMutationRoute, tags=["HR Departments and Teams"])
Page = Annotated[int, Query(ge=1)]
Limit = Annotated[int, Query(ge=1, le=500)]
DepartmentResponse = HRResponse[DepartmentRecord]
TeamResponse = HRResponse[TeamRecord]
EmployeeRoster = HRResponse[list[EmployeeRecord]]


@router.get("/departments", response_model=HRResponse[list[DepartmentRecord]])
@hr_operation
def list_departments(request: Request, actor: Actor):
    service = HRService(request, actor)
    access = service.permission("department", "list")
    return service.response(service.list_departments(visible=lambda row: service.visible("department", access, row)))


@router.post("/departments", status_code=201, response_model=DepartmentResponse)
@hr_operation
def create_department(request: Request, actor: Actor, payload: DepartmentCreate):
    service = HRService(request, actor)
    service.permission("department", "create")
    if "managerId" in payload.model_fields_set:
        service.permission("department", "assign_manager")
    return service.response(service.create_department(payload), created=True)


@router.get("/departments/{department_id}", response_model=DepartmentResponse)
@hr_operation
def get_department(request: Request, actor: Actor, department_id: UUID):
    service = HRService(request, actor)
    return service.response(service.get("department", department_id))


@router.patch("/departments/{department_id}", response_model=DepartmentResponse)
@hr_operation
def update_department(request: Request, actor: Actor, department_id: UUID, payload: DepartmentUpdate):
    service = HRService(request, actor)
    service.get("department", department_id, "update")
    if "managerId" in payload.model_fields_set:
        service.permission("department", "assign_manager")
    return service.response(service.update_department(department_id, payload))


@router.delete("/departments/{department_id}", response_model=DepartmentResponse)
@hr_operation
def archive_department(request: Request, actor: Actor, department_id: UUID):
    service = HRService(request, actor)
    service.get("department", department_id, "archive")
    return service.response(service.archive_department(department_id))


@router.patch("/departments/{department_id}/manager", response_model=DepartmentResponse)
@hr_operation
def set_department_manager(request: Request, actor: Actor, department_id: UUID, payload: DepartmentManagerAssignment):
    service = HRService(request, actor)
    service.get("department", department_id, "assign_manager")
    return service.response(service.set_department_manager(department_id, payload.managerId))


@router.get("/departments/{department_id}/teams", response_model=HRResponse[list[TeamRecord]],
            response_model_exclude_unset=True)
@hr_operation
def department_teams(request: Request, actor: Actor, department_id: UUID):
    service = HRService(request, actor)
    service.get("department", department_id)
    access = service.permission("team", "list")
    rows = service.department_teams(department_id)
    return service.response([row for row in rows if service.visible("team", access, row)])


@router.get("/teams", response_model=HRResponse[HRPage[TeamRecord]], response_model_exclude_unset=True)
@hr_operation
def list_teams(request: Request, actor: Actor, departmentId: UUID | None = None, status: Literal["Active", "Inactive"] | None = None,
               search: Annotated[str | None, Query(max_length=200)] = None, page: Page = 1, limit: Limit = 100):
    service = HRService(request, actor)
    access = service.permission("team", "list")
    rows, total = service.list_teams(departmentId, status, search, page, limit,
                                     visible=lambda row: service.visible("team", access, row))
    return service.page(rows, total, page, limit)


@router.post("/teams", status_code=201, response_model=TeamResponse, response_model_exclude_unset=True)
@hr_operation
def create_team(request: Request, actor: Actor, payload: TeamCreate):
    service = HRService(request, actor)
    service.permission("team", "create")
    if payload.model_fields_set & {"managerId", "status"}:
        service.permission("team", "manage_members")
    return service.response(service.create_team(payload), created=True)


@router.get("/teams/{team_id}", response_model=TeamResponse, response_model_exclude_unset=True)
@hr_operation
def get_team(request: Request, actor: Actor, team_id: UUID):
    service = HRService(request, actor)
    return service.response(service.get("team", team_id))


@router.patch("/teams/{team_id}", response_model=TeamResponse, response_model_exclude_unset=True)
@hr_operation
def update_team(request: Request, actor: Actor, team_id: UUID, payload: TeamUpdate):
    service = HRService(request, actor)
    service.get("team", team_id, "update")
    if payload.model_fields_set & {"managerId", "status"}:
        service.permission("team", "manage_members")
    return service.response(service.update_team(team_id, payload))


@router.delete("/teams/{team_id}", response_model=TeamResponse, response_model_exclude_unset=True)
@hr_operation
def archive_team(request: Request, actor: Actor, team_id: UUID):
    service = HRService(request, actor)
    service.get("team", team_id, "archive")
    return service.response(service.archive_team(team_id))


@router.get("/departments/{department_id}/employees", response_model=EmployeeRoster, response_model_exclude_unset=True)
@hr_operation
def department_employees(request: Request, actor: Actor, department_id: UUID):
    service = HRService(request, actor)
    service.get("department", department_id)
    access = service.permission("employee", "list")
    rows = service.department_employees(department_id)
    return service.response([row for row in rows if service.visible("employee", access, row)])


@router.get("/teams/{team_id}/employees", response_model=EmployeeRoster, response_model_exclude_unset=True)
@hr_operation
def team_employees(request: Request, actor: Actor, team_id: UUID):
    service = HRService(request, actor)
    service.get("team", team_id)
    access = service.permission("employee", "list")
    rows = service.team_employees(team_id)
    return service.response([row for row in rows if service.visible("employee", access, row)])


@router.post("/teams/{team_id}/employees", response_model=EmployeeRoster, response_model_exclude_unset=True)
@hr_operation
def assign_team_employees(request: Request, actor: Actor, team_id: UUID, payload: EmployeeIds):
    service = HRService(request, actor)
    service.get("team", team_id, "manage_members")
    rows = service.assign_team_employees(team_id, payload.employeeIds)
    return service.roster_response(rows)


@router.delete("/teams/{team_id}/employees/{employee_id}", response_model=HRResponse[dict[str, bool]])
@hr_operation
def remove_team_employee(request: Request, actor: Actor, team_id: UUID, employee_id: UUID):
    service = HRService(request, actor)
    service.get("team", team_id, "manage_members")
    service.remove_team_employee(team_id, employee_id)
    return service.response({"removed": True})

