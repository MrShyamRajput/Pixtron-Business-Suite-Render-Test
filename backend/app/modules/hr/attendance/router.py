from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Request

from app.modules.hr.attendance.schemas import (
    AttendanceCheckIn, AttendanceCheckOut, AttendanceCorrectionDecision,
    AttendanceCorrectionRequest, AttendanceDecision, AttendancePolicy, AttendanceRecord,
)
from app.modules.hr.dependencies import Actor, HRMutationRoute, hr_operation
from app.modules.hr.schemas import HRPage, HRResponse
from app.modules.hr.service import HRService


router = APIRouter(route_class=HRMutationRoute, tags=["HR Attendance"])
Page = Annotated[int, Query(ge=1)]
Limit = Annotated[int, Query(ge=1, le=200)]
RecordResponse = HRResponse[AttendanceRecord]
PagedResponse = HRResponse[HRPage[AttendanceRecord]]


@router.get("/attendance/policy", response_model=HRResponse[AttendancePolicy | None])
@hr_operation
def get_attendance_policy(request: Request, actor: Actor):
    service = HRService(request, actor)
    return service.response(service.attendance_policy())


@router.put("/attendance/policy", response_model=HRResponse[AttendancePolicy])
@hr_operation
def update_attendance_policy(request: Request, actor: Actor, payload: AttendancePolicy):
    service = HRService(request, actor)
    return service.response(service.attendance_policy(payload))


@router.get("/attendance/pending-approval", response_model=PagedResponse)
@hr_operation
def list_pending_attendance(request: Request, actor: Actor, employeeId: UUID | None = None,
                            page: Page = 1, limit: Limit = 50):
    service = HRService(request, actor)
    rows, total = service.rows("pending_approval", employeeId, None, None, page, limit, pending=True)
    return service.page(rows, total, page, limit)


@router.get("/attendance", response_model=PagedResponse)
@hr_operation
def list_attendance(request: Request, actor: Actor, employeeId: UUID | None = None,
                    fromDate: date | None = None, toDate: date | None = None,
                    page: Page = 1, limit: Limit = 10):
    service = HRService(request, actor)
    rows, total = service.rows("list", employeeId, fromDate, toDate, page, limit)
    return service.page(rows, total, page, limit)


@router.post("/attendance/check-in", status_code=201, response_model=RecordResponse)
@hr_operation
def attendance_check_in(request: Request, actor: Actor, payload: AttendanceCheckIn):
    service = HRService(request, actor)
    return service.response(service.capture(payload.employeeId, payload.occurredAt, checkout=False), created=True)


@router.post("/attendance/check-out", response_model=RecordResponse)
@hr_operation
def attendance_check_out(request: Request, actor: Actor, payload: AttendanceCheckOut):
    service = HRService(request, actor)
    return service.response(service.capture(
        payload.employeeId, payload.occurredAt, checkout=True, unpaid_breaks=payload.unpaidBreaks,
    ))


@router.get("/attendance/monthly-summary", response_model=HRResponse[dict])
@hr_operation
def attendance_monthly_summary(request: Request, actor: Actor, employeeId: UUID,
                               year: Annotated[int, Query(ge=2000, le=9999)],
                               month: Annotated[int, Query(ge=1, le=12)]):
    service = HRService(request, actor)
    return service.response(service.summary(employeeId, year, month))


@router.get("/attendance/reports", response_model=HRResponse[dict])
@hr_operation
def attendance_reports(request: Request, actor: Actor, employeeId: UUID | None = None,
                       fromDate: date | None = None, toDate: date | None = None,
                       page: Page = 1, limit: Limit = 10):
    service = HRService(request, actor)
    rows, total = service.rows("reports", employeeId, fromDate, toDate, page, limit)
    data = service.page(rows, total, page, limit)["data"]
    data["workedMinutes"] = sum(row.workedMinutes for row in rows)
    return service.response(data)


@router.get("/attendance/{attendance_id}", response_model=RecordResponse)
@hr_operation
def get_attendance(request: Request, actor: Actor, attendance_id: UUID):
    service = HRService(request, actor)
    return service.response(service.read(attendance_id))


@router.patch("/attendance/{attendance_id}/decision", response_model=RecordResponse)
@hr_operation
def decide_attendance(request: Request, actor: Actor, attendance_id: UUID, payload: AttendanceDecision):
    service = HRService(request, actor)
    return service.response(service.decide(attendance_id, payload))


@router.post("/attendance/{attendance_id}/correction-request", response_model=RecordResponse)
@hr_operation
def request_attendance_correction(request: Request, actor: Actor, attendance_id: UUID,
                                  payload: AttendanceCorrectionRequest):
    service = HRService(request, actor)
    return service.response(service.request_correction(attendance_id, payload))


@router.patch("/attendance/{attendance_id}/approve-correction", response_model=RecordResponse)
@hr_operation
def decide_attendance_correction(request: Request, actor: Actor, attendance_id: UUID,
                                 payload: AttendanceCorrectionDecision):
    service = HRService(request, actor)
    return service.response(service.decide_correction(attendance_id, payload))
