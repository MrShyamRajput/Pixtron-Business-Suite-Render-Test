from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException

from app.modules.hr.common import utc_now
from app.modules.hr.directory import employee_is_eligible
from app.modules.hr.leave.schemas import (
    HolidayCreate, HolidayRecord, HolidayUpdate, LeaveBalance, LeaveCreate, LeaveRecord, LeaveStatus,
)
from app.modules.settings.models import DataScope
from app.modules.settings.scopes import active_membership


class LeaveService:
    def _leave(self, leave_id: UUID) -> LeaveRecord:
        row = self.repository.leave_store.get_leave(leave_id)
        if row is None:
            raise HTTPException(404, "Leave application not found")
        return row

    def _visible_leave(self, access, row: LeaveRecord) -> bool:
        employee = self.repository.get_employee(row.employeeId)
        return bool(employee and self.visible("employee", access, employee))

    def leave_rows(self, action, employee_id=None, status_filter=None, from_date=None, to_date=None,
                   page=1, limit=10):
        access = self.permission("leave", action)
        if from_date and to_date and from_date > to_date:
            raise HTTPException(422, "fromDate must not be after toDate")
        rows = [row for row in self.repository.leave_store.leaves() if self._visible_leave(access, row)]
        if employee_id:
            rows = [row for row in rows if row.employeeId == employee_id]
        if status_filter:
            rows = [row for row in rows if row.status == status_filter]
        if from_date:
            rows = [row for row in rows if row.endDate >= from_date]
        if to_date:
            rows = [row for row in rows if row.startDate <= to_date]
        rows.sort(key=lambda row: (row.startDate, row.createdAt, str(row.id)), reverse=True)
        return rows[(page - 1) * limit:page * limit], len(rows)

    def read_leave(self, leave_id):
        access = self.permission("leave", "read")
        row = self._leave(leave_id)
        if not self._visible_leave(access, row):
            raise HTTPException(403, "Resource outside permitted scope")
        return row

    def submit_leave(self, payload: LeaveCreate):
        access = self.permission("leave", "create")
        employee = self._employee(payload.employeeId)
        if not self.visible("employee", access, employee):
            raise HTTPException(403, "Resource outside permitted scope")
        if not employee_is_eligible(employee):
            raise HTTPException(422, "Only active employees may apply for leave")
        if any(row.employeeId == employee.id and row.status in {LeaveStatus.PENDING, LeaveStatus.APPROVED}
               and row.startDate <= payload.endDate and payload.startDate <= row.endDate
               for row in self.repository.leave_store.leaves()):
            raise HTTPException(409, "Leave period overlaps an existing application")
        row = LeaveRecord(**payload.model_dump())
        self.repository.leave_store.save_leave(row)
        self.request.state.audit_target_id = row.id
        return row

    def decide_leave(self, leave_id, decision, reason):
        access = self.permission("leave", decision)
        row = self._leave(leave_id)
        employee = self._employee(row.employeeId)
        if (not self.visible("employee", access, employee) or not employee_is_eligible(employee)
                or not self.assigned_manager(employee)):
            raise HTTPException(403, "An assigned manager with permission is required")
        if row.status != LeaveStatus.PENDING:
            raise HTTPException(422, "Only pending leave can be decided")
        updated = row.model_copy(update={
            "status": LeaveStatus.APPROVED if decision == "approve" else LeaveStatus.REJECTED,
            "decisionBy": self.actor.id, "decisionReason": reason, "updatedAt": utc_now(),
        })
        self.repository.leave_store.save_leave(updated)
        return updated

    def cancel_leave(self, leave_id):
        access = self.permission("leave", "cancel")
        row = self._leave(leave_id)
        employee = self._employee(row.employeeId)
        if not self.visible("employee", access, employee):
            raise HTTPException(403, "Resource outside permitted scope")
        if row.status != LeaveStatus.PENDING:
            raise HTTPException(422, "Only pending leave can be cancelled")
        updated = row.model_copy(update={"status": LeaveStatus.CANCELLED, "updatedAt": utc_now()})
        self.repository.leave_store.save_leave(updated)
        return updated

    def leave_balance(self, employee_id, leave_type):
        access = self.permission("leave", "balance")
        employee = self._employee(employee_id)
        if not self.visible("employee", access, employee):
            raise HTTPException(403, "Resource outside permitted scope")
        used = sum((Decimal((row.endDate - row.startDate).days + 1)
                    for row in self.repository.leave_store.leaves()
                    if row.employeeId == employee_id and row.leaveType.casefold() == leave_type.casefold()
                    and row.status == LeaveStatus.APPROVED), Decimal(0))
        return LeaveBalance(employeeId=employee_id, leaveType=leave_type, usedDays=used)

    def _holiday(self, holiday_id):
        row = self.repository.leave_store.get_holiday(holiday_id)
        if row is None:
            raise HTTPException(404, "Holiday not found")
        return row

    def _holiday_visible(self, access, holiday):
        if DataScope.COMPANY in access.scopes:
            return True
        membership = active_membership(self.settings.hr, self.tenant_id, self.actor.employee_id)
        if membership is None:
            return False
        if holiday.departmentId is None:
            return bool(access.scopes & {DataScope.OWN, DataScope.TEAM, DataScope.DEPARTMENT})
        if holiday.departmentId in membership.department_ids:
            return bool(access.scopes & {DataScope.OWN, DataScope.DEPARTMENT})
        if DataScope.TEAM in access.scopes:
            return any(team.id in membership.team_ids and team.departmentId == holiday.departmentId
                       for team in self.repository.teams())
        return False

    def holiday_rows(self, year=None, department_id=None):
        access = self.permission("holiday", "list")
        if department_id is not None:
            self._department(department_id)
        rows = [row for row in self.repository.leave_store.holidays() if self._holiday_visible(access, row)]
        if year:
            rows = [row for row in rows if row.holidayDate.year == year]
        if department_id:
            rows = [row for row in rows if row.departmentId is None or row.departmentId == department_id]
        return sorted(rows, key=lambda row: (row.holidayDate, str(row.id)))

    def _holiday_management(self, access, department_id):
        if DataScope.COMPANY in access.scopes:
            return
        if department_id is None or DataScope.DEPARTMENT not in access.scopes:
            raise HTTPException(403, "Holiday management outside permitted scope")
        department = self._department(department_id)
        membership = active_membership(self.settings.hr, self.tenant_id, self.actor.employee_id)
        if (membership is None or department_id not in membership.department_ids
                or department.managerId != self.actor.employee_id):
            raise HTTPException(403, "Assigned department manager is required")

    def add_holiday(self, payload: HolidayCreate):
        access = self.permission("holiday", "create")
        self._holiday_management(access, payload.departmentId)
        if payload.departmentId:
            self._department(payload.departmentId)
        if any(row.holidayDate == payload.holidayDate and row.departmentId == payload.departmentId
               for row in self.repository.leave_store.holidays()):
            raise HTTPException(409, "Holiday already exists for this date and scope")
        row = HolidayRecord(**payload.model_dump(), createdBy=self.actor.id, updatedBy=self.actor.id)
        self.repository.leave_store.save_holiday(row)
        self.request.state.audit_target_id = row.id
        return row

    def update_holiday(self, holiday_id, payload: HolidayUpdate):
        access = self.permission("holiday", "update")
        row = self._holiday(holiday_id)
        changes = payload.model_dump(exclude_unset=True)
        target_department = changes.get("departmentId", row.departmentId)
        self._holiday_management(access, row.departmentId)
        self._holiday_management(access, target_department)
        if target_department:
            self._department(target_department)
        target_date = changes.get("holidayDate", row.holidayDate)
        if target_date is None or changes.get("name", row.name) is None:
            raise HTTPException(422, "Holiday date and name are required")
        if any(other.id != holiday_id and other.holidayDate == target_date
               and other.departmentId == target_department for other in self.repository.leave_store.holidays()):
            raise HTTPException(409, "Holiday already exists for this date and scope")
        updated = row.model_copy(update=changes | {"updatedBy": self.actor.id, "updatedAt": utc_now()})
        self.repository.leave_store.save_holiday(updated)
        return updated

    def delete_holiday(self, holiday_id):
        access = self.permission("holiday", "delete")
        row = self._holiday(holiday_id)
        self._holiday_management(access, row.departmentId)
        self.repository.leave_store.delete_holiday(holiday_id)
        return row
