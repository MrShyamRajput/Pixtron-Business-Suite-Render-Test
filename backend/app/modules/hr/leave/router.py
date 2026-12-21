from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Request

from app.modules.hr.dependencies import Actor, HRMutationRoute, hr_operation
from app.modules.hr.leave.schemas import (
    HolidayCreate, HolidayRecord, HolidayUpdate, LeaveBalance, LeaveCreate,
    LeaveDecision, LeaveRecord, LeaveStatus,
)
from app.modules.hr.schemas import HRPage, HRResponse
from app.modules.hr.service import HRService


router = APIRouter(route_class=HRMutationRoute, tags=["HR Leave and Holidays"])
Page = Annotated[int, Query(ge=1)]
Limit = Annotated[int, Query(ge=1, le=100)]
LeaveResponse = HRResponse[LeaveRecord]
HolidayResponse = HRResponse[HolidayRecord]


@router.get("/leaves", response_model=HRResponse[HRPage[LeaveRecord]])
@hr_operation
def list_leaves(request: Request, actor: Actor, employeeId: UUID | None = None,
                statusFilter: LeaveStatus | None = None, fromDate: date | None = None,
                toDate: date | None = None, page: Page = 1, limit: Limit = 10):
    service = HRService(request, actor)
    rows, total = service.leave_rows("list", employeeId, statusFilter, fromDate, toDate, page, limit)
    return service.page(rows, total, page, limit)


@router.post("/leaves", status_code=201, response_model=LeaveResponse)
@hr_operation
def create_leave(request: Request, actor: Actor, payload: LeaveCreate):
    service = HRService(request, actor)
    return service.response(service.submit_leave(payload), created=True)


@router.get("/leaves/balance/{employee_id}", response_model=HRResponse[LeaveBalance])
@hr_operation
def leave_balance(request: Request, actor: Actor, employee_id: UUID,
                  leaveType: Annotated[str, Query(min_length=1)]):
    service = HRService(request, actor)
    return service.response(service.leave_balance(employee_id, leaveType))


@router.get("/leaves/reports", response_model=HRResponse[dict])
@hr_operation
def leave_reports(request: Request, actor: Actor, year: Annotated[int | None, Query(ge=2000, le=9999)] = None,
                  employeeId: UUID | None = None):
    service = HRService(request, actor)
    rows, _ = service.leave_rows("reports", employeeId, page=1, limit=1000000)
    if year:
        rows = [row for row in rows if row.startDate.year == year or row.endDate.year == year]
    counts = {status.value: sum(row.status == status for row in rows) for status in LeaveStatus}
    return service.response({"items": rows, "total": len(rows), "byStatus": counts})


@router.get("/leaves/{leave_id}", response_model=LeaveResponse)
@hr_operation
def get_leave(request: Request, actor: Actor, leave_id: UUID):
    service = HRService(request, actor)
    return service.response(service.read_leave(leave_id))


@router.patch("/leaves/{leave_id}/approve", response_model=LeaveResponse)
@hr_operation
def approve_leave(request: Request, actor: Actor, leave_id: UUID, payload: LeaveDecision):
    service = HRService(request, actor)
    return service.response(service.decide_leave(leave_id, "approve", payload.reason))


@router.patch("/leaves/{leave_id}/reject", response_model=LeaveResponse)
@hr_operation
def reject_leave(request: Request, actor: Actor, leave_id: UUID, payload: LeaveDecision):
    service = HRService(request, actor)
    return service.response(service.decide_leave(leave_id, "reject", payload.reason))


@router.post("/leaves/{leave_id}/cancel", response_model=LeaveResponse)
@hr_operation
def cancel_leave(request: Request, actor: Actor, leave_id: UUID):
    service = HRService(request, actor)
    return service.response(service.cancel_leave(leave_id))


@router.get("/holiday-calendar", response_model=HRResponse[list[HolidayRecord]])
@hr_operation
def list_holidays(request: Request, actor: Actor,
                  year: Annotated[int | None, Query(ge=2000, le=9999)] = None,
                  departmentId: UUID | None = None):
    service = HRService(request, actor)
    return service.response(service.holiday_rows(year, departmentId))


@router.post("/holiday-calendar", status_code=201, response_model=HolidayResponse)
@hr_operation
def create_holiday(request: Request, actor: Actor, payload: HolidayCreate):
    service = HRService(request, actor)
    return service.response(service.add_holiday(payload), created=True)


@router.patch("/holiday-calendar/{holiday_id}", response_model=HolidayResponse)
@hr_operation
def update_holiday(request: Request, actor: Actor, holiday_id: UUID, payload: HolidayUpdate):
    service = HRService(request, actor)
    return service.response(service.update_holiday(holiday_id, payload))


@router.delete("/holiday-calendar/{holiday_id}", response_model=HolidayResponse)
@hr_operation
def delete_holiday(request: Request, actor: Actor, holiday_id: UUID):
    service = HRService(request, actor)
    return service.response(service.delete_holiday(holiday_id))
