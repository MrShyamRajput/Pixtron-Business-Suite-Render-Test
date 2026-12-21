from datetime import UTC, date, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException

from app.modules.hr.attendance.schemas import (
    AttendanceCorrectionDecision, AttendanceCorrectionRequest, AttendanceDecision,
    AttendanceRecord, AttendanceStatus, office_timezone,
)
from app.modules.hr.common import utc_now
from app.modules.hr.directory import employee_is_eligible
from app.modules.hr.leave.schemas import LeaveStatus
from app.modules.settings.models import DataScope
from app.modules.settings.scopes import ResourceScope


class AttendanceService:
    """Manual attendance against the host HR directory and live DRBAC grants."""

    def attendance_policy(self, payload=None):
        action = "update_policy" if payload is not None else "read_policy"
        if DataScope.COMPANY not in self.permission("attendance", action).scopes:
            raise HTTPException(403, "Company scope required")
        store = self.repository.attendance_store
        if payload is not None:
            store.policy = payload
        return store.policy

    def _classification(self, employee, policy, check_in, minutes=None):
        if policy is None:
            return {}
        local = check_in.astimezone(office_timezone(policy.timezone))
        day = local.date()
        holiday = min(
            (h for h in self.repository.leave_store.holidays()
             if h.holidayDate == day and h.departmentId in {None, employee.departmentId}),
            key=lambda h: h.departmentId is None, default=None,
        )
        on_leave = any(
            leave.employeeId == employee.id and leave.status == LeaveStatus.APPROVED
            and leave.startDate <= day <= leave.endDate
            for leave in self.repository.leave_store.leaves()
        )
        late_after = datetime.combine(day, policy.officeStart) + timedelta(minutes=policy.lateGraceMinutes)
        if holiday:
            classification = "Holiday"
        elif on_leave:
            classification = "Approved Leave"
        elif day.isoweekday() not in policy.workingDays:
            classification = "Weekly Off"
        elif minutes is None:
            classification = None
        elif minutes >= policy.fullDayMinutes:
            classification = "Full Day"
        elif minutes >= policy.halfDayMinutes:
            classification = "Half Day"
        else:
            classification = "Short Day"
        return dict(
            officeDate=day, dayClassification=classification,
            isLate=not (holiday or on_leave or classification == "Weekly Off")
            and local.replace(tzinfo=None) > late_after,
            isHoliday=holiday is not None, holidayName=holiday.name if holiday else None,
        )

    @staticmethod
    def _utc(value: datetime | None) -> datetime:
        value = value or utc_now()
        if value.tzinfo is None or value.utcoffset() is None:
            raise HTTPException(422, "Timestamp must include a UTC offset")
        return value.astimezone(UTC)

    def _attendance(self, attendance_id: UUID) -> AttendanceRecord:
        row = self.repository.attendance_store.get(attendance_id)
        if row is None:
            raise HTTPException(404, "Attendance record not found")
        return row

    def _subject(self, employee_id: UUID):
        return self._employee(employee_id)

    def _scope(self, access, employee) -> bool:
        return access.allows(ResourceScope(
            tenant_id=self.tenant_id, employee_id=employee.id,
            owner_user_id=self.actor.id if self.actor.employee_id == employee.id else None,
        ))

    def _require_scope(self, access, employee):
        if not self._scope(access, employee):
            raise HTTPException(403, "Resource outside permitted scope")

    def _decision_access(self, employee, action):
        access = self.permission("attendance", action)
        self._require_scope(access, employee)
        if not employee_is_eligible(employee) or not self.assigned_manager(employee):
            raise HTTPException(403, "An assigned manager is required")

    def _net_minutes(self, check_in, check_out, unpaid_breaks):
        normalized = sorted(
            (item.model_copy(update={"startAt": self._utc(item.startAt), "endAt": self._utc(item.endAt)})
             for item in unpaid_breaks), key=lambda item: item.startAt,
        )
        previous_end = check_in
        elapsed = check_out - check_in
        for item in normalized:
            if not previous_end <= item.startAt < item.endAt <= check_out:
                raise HTTPException(422, "Unpaid breaks must be within attendance hours and cannot overlap")
            elapsed -= item.endAt - item.startAt
            previous_end = item.endAt
        return int(elapsed.total_seconds() // 60), normalized

    def capture(self, employee_id: UUID, occurred_at: datetime | None, *, checkout: bool, unpaid_breaks=()):
        access = self.permission("attendance", "check_out" if checkout else "check_in")
        employee = self._subject(employee_id)
        self._require_scope(access, employee)
        if not employee_is_eligible(employee):
            raise HTTPException(422, "Only active employees can record attendance")
        instant = self._utc(occurred_at)
        work_date = instant.date()
        holidays = [holiday for holiday in self.repository.leave_store.holidays()
                    if holiday.holidayDate == work_date and holiday.departmentId in {None, employee.departmentId}]
        holiday = next(iter(sorted(holidays, key=lambda item: item.departmentId is None)), None)
        existing = next((row for row in self.repository.attendance_store.list()
                         if row.employeeId == employee_id and row.workDate == work_date), None)
        if checkout:
            if existing is None or existing.checkInAt is None:
                raise HTTPException(422, "Check-in is required before check-out")
            if existing.checkOutAt is not None:
                raise HTTPException(409, "Employee already checked out for this UTC date")
            if instant < existing.checkInAt:
                raise HTTPException(422, "Check-out must be after check-in")
            minutes, breaks = self._net_minutes(existing.checkInAt, instant, unpaid_breaks)
            policy = self.repository.attendance_store.policy_snapshots.get(existing.id)
            row = existing.model_copy(update={
                "checkOutAt": instant,
                "workedMinutes": minutes,
                "unpaidBreaks": breaks,
                **self._classification(employee, policy, existing.checkInAt, minutes),
                "status": AttendanceStatus.PENDING, "updatedAt": utc_now(),
            })
        else:
            if existing and existing.checkInAt:
                raise HTTPException(409, "Employee already checked in for this UTC date")
            store = self.repository.attendance_store
            details = dict(isHoliday=holiday is not None, holidayName=holiday.name if holiday else None)
            details.update(self._classification(employee, store.policy, instant))
            row = AttendanceRecord(employeeId=employee_id, workDate=work_date, checkInAt=instant, **details)
            if store.policy is not None:
                store.policy_snapshots[row.id] = store.policy.model_copy(deep=True)
        self.repository.attendance_store.save(row)
        self.request.state.audit_target_id = row.id
        return row

    def rows(self, action: str, employee_id: UUID | None, from_date: date | None,
             to_date: date | None, page: int, limit: int, *, pending=False):
        access = self.permission("attendance", action)
        if from_date and to_date and from_date > to_date:
            raise HTTPException(422, "fromDate must not be after toDate")
        rows = []
        for row in self.repository.attendance_store.list():
            employee = self.repository.get_employee(row.employeeId)
            if employee is None or not self._scope(access, employee):
                continue
            if pending and (row.status != AttendanceStatus.PENDING or not self.assigned_manager(employee)
                            or employee.id == self.actor.employee_id):
                continue
            rows.append(row)
        if employee_id is not None:
            rows = [row for row in rows if row.employeeId == employee_id]
        if from_date:
            rows = [row for row in rows if row.workDate >= from_date]
        if to_date:
            rows = [row for row in rows if row.workDate <= to_date]
        rows.sort(key=lambda row: (row.workDate, str(row.employeeId), str(row.id)), reverse=True)
        total = len(rows)
        return rows[(page - 1) * limit:page * limit], total

    def read(self, attendance_id: UUID):
        access = self.permission("attendance", "read")
        row = self._attendance(attendance_id)
        self._require_scope(access, self._subject(row.employeeId))
        return row

    def summary(self, employee_id: UUID, year: int, month: int):
        self.permission("attendance", "monthly_summary")
        employee = self._subject(employee_id)
        self._require_scope(self.permission("attendance", "monthly_summary"), employee)
        rows = [row for row in self.repository.attendance_store.list()
                if row.employeeId == employee_id and row.workDate.year == year and row.workDate.month == month]
        approved = [row for row in rows if row.status == AttendanceStatus.APPROVED]
        return {"employeeId": employee_id, "year": year, "month": month,
                "daysPresent": len(approved), "workedMinutes": sum(row.workedMinutes for row in approved),
                "records": rows}

    def decide(self, attendance_id: UUID, payload: AttendanceDecision):
        row = self._attendance(attendance_id)
        self._decision_access(self._subject(row.employeeId), "decide")
        if row.status != AttendanceStatus.PENDING:
            raise HTTPException(422, "Only pending attendance can be decided")
        if payload.decision == "approve" and row.checkOutAt is None:
            raise HTTPException(422, "Check-out must be recorded before approval")
        updated = row.model_copy(update={
            "status": AttendanceStatus.APPROVED if payload.decision == "approve" else AttendanceStatus.REJECTED,
            "decisionBy": self.actor.id, "decisionAt": utc_now(),
            "decisionReason": payload.reason, "updatedAt": utc_now(),
        })
        self.repository.attendance_store.save(updated)
        return updated

    def request_correction(self, attendance_id: UUID, payload: AttendanceCorrectionRequest):
        row = self._attendance(attendance_id)
        self._require_scope(self.permission("attendance", "request_correction"), self._subject(row.employeeId))
        if row.correctionStatus == "Pending":
            raise HTTPException(409, "A correction request is already pending")
        corrected = payload.model_copy(update={
            "requestedCheckInAt": self._utc(payload.requestedCheckInAt) if payload.requestedCheckInAt else None,
            "requestedCheckOutAt": self._utc(payload.requestedCheckOutAt) if payload.requestedCheckOutAt else None,
        })
        updated = row.model_copy(update={
            "correctionStatus": "Pending", "correctionRequest": corrected,
            "status": AttendanceStatus.PENDING, "decisionBy": None, "decisionAt": None,
            "updatedAt": utc_now(),
        })
        self.repository.attendance_store.save(updated)
        return updated

    def decide_correction(self, attendance_id: UUID, payload: AttendanceCorrectionDecision):
        row = self._attendance(attendance_id)
        self._decision_access(self._subject(row.employeeId), "decide_correction")
        if row.correctionStatus != "Pending" or row.correctionRequest is None:
            raise HTTPException(422, "No pending correction request")
        changes = {"correctionStatus": "Approved" if payload.decision == "approve" else "Rejected",
                   "correctionDecisionReason": payload.reason, "updatedAt": utc_now()}
        if payload.decision == "approve":
            check_in = row.correctionRequest.requestedCheckInAt or row.checkInAt
            check_out = row.correctionRequest.requestedCheckOutAt or row.checkOutAt
            if check_in is None or check_out is None or check_out < check_in:
                raise HTTPException(422, "A valid check-in and check-out are required")
            minutes, _ = self._net_minutes(check_in, check_out, row.unpaidBreaks)
            changes.update(self._classification(
                self._subject(row.employeeId),
                self.repository.attendance_store.policy_snapshots.get(row.id), check_in, minutes,
            ))
            changes.update(checkInAt=check_in, checkOutAt=check_out,
                           workedMinutes=minutes,
                           status=AttendanceStatus.APPROVED, decisionBy=self.actor.id,
                           decisionAt=utc_now(), decisionReason=payload.reason)
        updated = row.model_copy(update=changes)
        self.repository.attendance_store.save(updated)
        return updated
