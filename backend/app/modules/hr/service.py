from fastapi import HTTPException

from app.modules.hr.departments.service import DepartmentsService
from app.modules.hr.attendance.service import AttendanceService
from app.modules.hr.leave.service import LeaveService
from app.modules.hr.payroll.service import PayrollService
from app.modules.hr.directory import employee_is_eligible
from app.modules.hr.employees.schemas import EmployeeUpdate
from app.modules.hr.employees.service import EmployeesService
from app.modules.settings.dependencies import resolve_permission
from app.modules.settings.models import DataScope
from app.modules.settings.scopes import ResourceScope, active_membership


class HRService(EmployeesService, DepartmentsService, AttendanceService, LeaveService, PayrollService):
    def __init__(self, request, actor):
        self.request = request
        self.actor = actor
        self.tenant_id = actor.tenant_id
        self.settings = request.app.state.settings_service
        if self.tenant_id is None:
            raise HTTPException(403, "HR is tenant-scoped")
        if not request.app.state.company_service.allows_access(self.tenant_id):
            raise HTTPException(401, "Invalid or expired session")
        self.repository = request.app.state.hr_repository.for_tenant(self.tenant_id)

    def permission(self, feature, action):
        return resolve_permission(self.request, self.actor, ("hr", feature, action))

    def assigned_manager(self, employee):
        actor_id = self.actor.employee_id
        if actor_id is None or actor_id == employee.id:
            return False
        actor = self.repository.get_employee(actor_id)
        if actor is None or not employee_is_eligible(actor):
            return False
        if employee.reportingManagerId == actor_id:
            return True
        department = self.repository.get_department(employee.departmentId) if employee.departmentId else None
        return bool(department and not department.archived and department.managerId == actor_id)

    def visible(self, feature, access, row):
        if DataScope.COMPANY in access.scopes:
            return True
        if feature == "employee":
            return access.allows(ResourceScope(
                tenant_id=self.tenant_id, employee_id=row.id,
                owner_user_id=self.actor.id if self.actor.employee_id == row.id else None,
            ))
        membership = active_membership(self.settings.hr, self.tenant_id, self.actor.employee_id)
        if membership is None:
            return False
        if feature == "department":
            return DataScope.DEPARTMENT in access.scopes and row.id in membership.department_ids
        return (
            DataScope.TEAM in access.scopes and row.id in membership.team_ids
            or DataScope.DEPARTMENT in access.scopes and row.departmentId in membership.department_ids
        )

    def get(self, feature, resource_id, action="read"):
        access = self.permission(feature, action)
        lookup = {"employee": self._employee, "department": self._department, "team": self.get_team}
        row = lookup[feature](resource_id)
        if not self.visible(feature, access, row):
            raise HTTPException(403, "Resource outside permitted scope")
        return row

    def employee_write(self, payload, employee_id=None):
        fields = payload.model_fields_set
        for field, action in (
            ("departmentId", "assign_department"), ("reportingManagerId", "assign_manager"),
            ("employmentStatus", "change_status"),
        ):
            if field in fields:
                self.permission("employee", action)
        if employee_id is None:
            return self.create_employee(payload)
        previous = self._employee(employee_id)
        row = self.update_employee(employee_id, payload)
        mailbox = self.request.app.state.mailbox_verification
        if row.email != previous.email:
            mailbox.contact_changed(self.tenant_id, row.id)
        if "employmentStatus" in fields and not employee_is_eligible(row):
            mailbox.invalidate_pending(self.tenant_id, row.id)
            self.settings.employee_deactivated(self.tenant_id, row.id)
        return row

    def employee_status(self, employee_id, status):
        return self.employee_write(EmployeeUpdate(employmentStatus=status), employee_id)

    def archive_and_revoke(self, employee_id):
        row = self.archive_employee(employee_id)
        self.request.app.state.mailbox_verification.invalidate_pending(self.tenant_id, employee_id)
        self.settings.employee_deactivated(self.tenant_id, employee_id)
        return row

    def serialize(self, value):
        if isinstance(value, list):
            return [self.serialize(row) for row in value]
        if hasattr(value, "model_dump"):
            roles = self.actor.role_codes
            privileged = bool(roles & {"hr", "company_admin"})
            excluded = set() if privileged else {"notes", "employeeIds"}
            return value.model_dump(exclude=excluded)
        return value

    def response(self, value, *, created=False):
        if created:
            self.request.state.audit_target_id = value.id
        return {"success": True, "message": "Success", "data": self.serialize(value)}

    def roster_response(self, rows):
        try:
            access = self.permission("employee", "list")
        except HTTPException as error:
            if error.status_code != 403:
                raise
            return self.response([])
        return self.response([row for row in rows if self.visible("employee", access, row)])

    def page(self, rows, total, page, limit):
        return self.response({
            "items": self.serialize(rows), "total": total, "page": page, "limit": limit,
            "pages": (total + limit - 1) // limit,
        })
