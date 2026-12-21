from calendar import monthrange
from datetime import date
from decimal import Decimal
from hashlib import sha256
from uuid import UUID

from fastapi import HTTPException

from app.modules.hr.common import utc_now
from app.modules.hr.employees.schemas import EmploymentStatus
from app.modules.hr.payroll.schemas import (
    PayrollLine, PayrollRecord, PayrollRunRequest, SalaryStructureCreate, SalaryStructureRecord,
)


class PayrollService:
    def _payroll(self, payroll_id: UUID) -> PayrollRecord:
        row = self.repository.payroll_store.get_run(payroll_id)
        if row is None:
            raise HTTPException(404, "Payroll run not found")
        return row

    def _salary_scope(self, access, employee_id):
        employee = self._employee(employee_id)
        if not self.visible("employee", access, employee):
            raise HTTPException(403, "Resource outside permitted scope")
        return employee

    def salary_structures(self, employee_id=None):
        access = self.permission("salary_structure", "list")
        rows = [row for row in self.repository.payroll_store.structures() if row.active]
        rows = [row for row in rows if (employee := self.repository.get_employee(row.employeeId))
                and self.visible("employee", access, employee)]
        if employee_id:
            rows = [row for row in rows if row.employeeId == employee_id]
        return sorted(rows, key=lambda row: (str(row.employeeId), row.effectiveFrom), reverse=True)

    def save_salary_structure(self, payload: SalaryStructureCreate, structure_id=None):
        action = "update" if structure_id else "create"
        access = self.permission("salary_structure", action)
        self._salary_scope(access, payload.employeeId)
        previous = self.repository.payroll_store.get_structure(structure_id) if structure_id else None
        if structure_id and previous is None:
            raise HTTPException(404, "Salary structure not found")
        if previous and previous.employeeId != payload.employeeId:
            raise HTTPException(422, "Salary structure employee cannot be changed")
        for row in self.repository.payroll_store.structures():
            if row.id != structure_id and row.active and row.employeeId == payload.employeeId \
                    and row.effectiveFrom == payload.effectiveFrom:
                raise HTTPException(409, "An active salary structure already exists for this date")
        if previous:
            record = SalaryStructureRecord(**payload.model_dump(), id=previous.id,
                                           effectiveTo=previous.effectiveTo, active=previous.active,
                                           createdAt=previous.createdAt, updatedAt=utc_now())
        else:
            record = SalaryStructureRecord(**payload.model_dump())
        self.repository.payroll_store.save_structure(record)
        self.request.state.audit_target_id = record.id
        return record

    @staticmethod
    def _fingerprint(payload: PayrollRunRequest):
        selected = sorted(str(value) for value in set(payload.employeeIds or []))
        return sha256(f"{payload.periodYear}:{payload.periodMonth}:{','.join(selected) if selected else '*'}".encode()).hexdigest()

    def run_payroll(self, payload: PayrollRunRequest):
        self.permission("payroll", "run")
        store = self.repository.payroll_store
        fingerprint = self._fingerprint(payload)
        if payload.idempotencyKey:
            previous = store.run_by_key(payload.idempotencyKey)
            if previous:
                if store.fingerprint_by_key(payload.idempotencyKey) != fingerprint:
                    raise HTTPException(409, "Idempotency key was used for another payroll request")
                return previous
        selected = set(payload.employeeIds or [])
        eligible = [employee for employee in self.repository.employees()
                    if not employee.archived and employee.employmentStatus == EmploymentStatus.ACTIVE
                    and (not selected or employee.id in selected)]
        if selected and selected != {employee.id for employee in eligible}:
            raise HTTPException(404, "One or more selected active employees were not found")
        period_start = date(payload.periodYear, payload.periodMonth, 1)
        period_end = date(payload.periodYear, payload.periodMonth,
                          monthrange(payload.periodYear, payload.periodMonth)[1])
        structures = self.repository.payroll_store.structures()
        lines = []
        for employee in eligible:
            candidates = [structure for structure in structures if structure.employeeId == employee.id
                          and structure.active and structure.effectiveFrom <= period_end
                          and (structure.effectiveTo is None or structure.effectiveTo >= period_start)]
            if not candidates:
                if selected:
                    raise HTTPException(422, "A selected employee lacks an effective salary structure")
                continue
            structure = max(candidates, key=lambda item: item.effectiveFrom)
            earnings = [part for part in structure.components if part.kind == "earning"]
            deductions = [part for part in structure.components if part.kind == "deduction"]
            gross = sum((part.amount for part in earnings), Decimal(0))
            deduction_total = sum((part.amount for part in deductions), Decimal(0))
            if deduction_total > gross:
                raise HTTPException(422, "Deductions exceed gross pay")
            lines.append(PayrollLine(employeeId=employee.id,
                                     employeeName=f"{employee.firstName} {employee.lastName}",
                                     salaryStructureId=structure.id, currency=structure.currency,
                                     earnings=earnings, deductions=deductions, grossPay=gross,
                                     totalDeductions=deduction_total, netPay=gross - deduction_total))
        if not lines:
            raise HTTPException(422, "No active employees have an effective salary structure")
        if len({line.currency for line in lines}) > 1:
            raise HTTPException(422, "A payroll run cannot combine currencies")
        included = {line.employeeId for line in lines}
        for prior in store.runs():
            if prior.periodYear == payload.periodYear and prior.periodMonth == payload.periodMonth \
                    and included & {line.employeeId for line in prior.lines}:
                raise HTTPException(409, "A payroll run already exists for one or more employees in this period")
        record = PayrollRecord(periodYear=payload.periodYear, periodMonth=payload.periodMonth,
                               lines=lines, totalGrossPay=sum((line.grossPay for line in lines), Decimal(0)),
                               totalDeductions=sum((line.totalDeductions for line in lines), Decimal(0)),
                               totalNetPay=sum((line.netPay for line in lines), Decimal(0)),
                               idempotencyKey=payload.idempotencyKey, createdBy=self.actor.id)
        store.save_run(record)
        if payload.idempotencyKey:
            store.set_key(payload.idempotencyKey, record.id, fingerprint)
        self.request.state.audit_target_id = record.id
        return record

    def submit_payroll(self, payroll_id):
        self.permission("payroll", "submit_approval")
        record = self._payroll(payroll_id)
        if record.status != "Calculated":
            raise HTTPException(422, "Only calculated payroll can be submitted")
        updated = record.model_copy(update={"status": "Pending Approval", "submittedBy": self.actor.id,
                                            "updatedAt": utc_now()})
        self.repository.payroll_store.save_run(updated)
        return updated

    def _payroll_decision_access(self, record, action):
        self.permission("payroll", action)
        if self.actor.id in {record.createdBy, record.submittedBy}:
            raise HTTPException(403, "The payroll creator or submitter cannot decide this run")
        if self.actor.employee_id in {line.employeeId for line in record.lines}:
            raise HTTPException(403, "A payroll employee cannot decide this run")

    def decide_payroll(self, payroll_id, *, approve: bool, reason=None):
        record = self._payroll(payroll_id)
        self._payroll_decision_access(record, "approve" if approve else "reject")
        if record.status != "Pending Approval":
            raise HTTPException(422, "Only pending payroll can be decided")
        changes = ({"status": "Approved", "approvedBy": self.actor.id, "approvedAt": utc_now(),
                    "rejectionReason": None} if approve else
                   {"status": "Calculated", "approvedBy": None, "approvedAt": None,
                    "rejectionReason": reason})
        updated = record.model_copy(update=changes | {"updatedAt": utc_now()})
        self.repository.payroll_store.save_run(updated)
        return updated

    def finalize_payroll(self, payroll_id):
        self.permission("payroll", "finalize")
        record = self._payroll(payroll_id)
        if record.status != "Approved":
            raise HTTPException(422, "Only approved payroll can be finalized")
        if record.approvedBy == self.actor.id:
            raise HTTPException(403, "A separate authorized finalizer is required")
        updated = record.model_copy(update={"status": "Finalized", "updatedAt": utc_now()})
        self.repository.payroll_store.save_run(updated)
        return updated

    def payslip(self, payroll_id, employee_id):
        access = self.permission("payroll", "payslip")
        self._salary_scope(access, employee_id)
        record = self._payroll(payroll_id)
        if record.status != "Finalized":
            raise HTTPException(422, "Payslips are available only for finalized payroll")
        line = next((line for line in record.lines if line.employeeId == employee_id), None)
        if line is None:
            raise HTTPException(404, "Employee payslip not found in this run")
        return line

    def payroll_reports(self, year=None, month=None, employee_id=None):
        access = self.permission("payroll", "reports")
        rows = []
        for run in self.repository.payroll_store.runs():
            for line in run.lines:
                employee = self.repository.get_employee(line.employeeId)
                if employee and self.visible("employee", access, employee):
                    rows.append({"payrollId": run.id, "periodYear": run.periodYear,
                                 "periodMonth": run.periodMonth, "status": run.status,
                                 "paymentStatus": run.paymentStatus, "line": line})
        if year is not None:
            rows = [row for row in rows if row["periodYear"] == year]
        if month is not None:
            rows = [row for row in rows if row["periodMonth"] == month]
        if employee_id is not None:
            rows = [row for row in rows if row["line"].employeeId == employee_id]
        return rows
