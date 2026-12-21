from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Request

from app.modules.hr.dependencies import Actor, HRMutationRoute, hr_operation
from app.modules.hr.payroll.schemas import (
    PayrollLine, PayrollRecord, PayrollRejection, PayrollRunRequest,
    SalaryStructureCreate, SalaryStructureRecord,
)
from app.modules.hr.schemas import HRResponse
from app.modules.hr.service import HRService


router = APIRouter(route_class=HRMutationRoute, tags=["HR Payroll"])
RunResponse = HRResponse[PayrollRecord]
StructureResponse = HRResponse[SalaryStructureRecord]


@router.get("/payroll/salary-structures", response_model=HRResponse[list[SalaryStructureRecord]])
@hr_operation
def list_salary_structures(request: Request, actor: Actor, employeeId: UUID | None = None):
    service = HRService(request, actor)
    return service.response(service.salary_structures(employeeId))


@router.post("/payroll/salary-structures", status_code=201, response_model=StructureResponse)
@hr_operation
def create_salary_structure(request: Request, actor: Actor, payload: SalaryStructureCreate):
    service = HRService(request, actor)
    return service.response(service.save_salary_structure(payload), created=True)


@router.patch("/payroll/salary-structures/{structure_id}", response_model=StructureResponse)
@hr_operation
def update_salary_structure(request: Request, actor: Actor, structure_id: UUID,
                            payload: SalaryStructureCreate):
    service = HRService(request, actor)
    return service.response(service.save_salary_structure(payload, structure_id))


@router.post("/payroll/run", status_code=201, response_model=RunResponse)
@hr_operation
def run_payroll(request: Request, actor: Actor, payload: PayrollRunRequest):
    service = HRService(request, actor)
    return service.response(service.run_payroll(payload), created=True)


@router.patch("/payroll/{payroll_id}/submit-approval", response_model=RunResponse)
@hr_operation
def submit_payroll_for_approval(request: Request, actor: Actor, payroll_id: UUID):
    service = HRService(request, actor)
    return service.response(service.submit_payroll(payroll_id))


@router.patch("/payroll/{payroll_id}/approve", response_model=RunResponse)
@hr_operation
def approve_payroll(request: Request, actor: Actor, payroll_id: UUID):
    service = HRService(request, actor)
    return service.response(service.decide_payroll(payroll_id, approve=True))


@router.patch("/payroll/{payroll_id}/reject", response_model=RunResponse)
@hr_operation
def reject_payroll(request: Request, actor: Actor, payroll_id: UUID, payload: PayrollRejection):
    service = HRService(request, actor)
    return service.response(service.decide_payroll(payroll_id, approve=False, reason=payload.reason))


@router.patch("/payroll/{payroll_id}/finalize", response_model=RunResponse)
@hr_operation
def finalize_payroll(request: Request, actor: Actor, payroll_id: UUID):
    service = HRService(request, actor)
    return service.response(service.finalize_payroll(payroll_id))


@router.get("/payroll/{payroll_id}/payslip", response_model=HRResponse[PayrollLine])
@hr_operation
def get_payslip(request: Request, actor: Actor, payroll_id: UUID, employeeId: UUID):
    service = HRService(request, actor)
    return service.response(service.payslip(payroll_id, employeeId))


@router.get("/payroll/reports", response_model=HRResponse[list[dict]])
@hr_operation
def payroll_reports(request: Request, actor: Actor,
                    year: Annotated[int | None, Query(ge=2000, le=9999)] = None,
                    month: Annotated[int | None, Query(ge=1, le=12)] = None,
                    employeeId: UUID | None = None):
    service = HRService(request, actor)
    return service.response(service.payroll_reports(year, month, employeeId))
