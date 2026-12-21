from uuid import UUID

from app.modules.hr.departments.repository import InMemoryDepartmentRepository
from app.modules.hr.employees.repository import InMemoryEmployeeRepository
from app.modules.hr.attendance.repository import InMemoryAttendanceRepository
from app.modules.hr.leave.repository import InMemoryLeaveRepository
from app.modules.hr.payroll.repository import InMemoryPayrollRepository


class HRTenantRepository:
    def __init__(self):
        self.employee_store = InMemoryEmployeeRepository()
        self.organization = InMemoryDepartmentRepository()
        self.attendance_store = InMemoryAttendanceRepository()
        self.leave_store = InMemoryLeaveRepository()
        self.payroll_store = InMemoryPayrollRepository()

    def employees(self):
        return self.employee_store.list()

    def get_employee(self, employee_id):
        return self.employee_store.get(employee_id)

    def save_employee(self, employee):
        return self.employee_store.save(employee)

    def departments(self):
        return self.organization.list()

    def get_department(self, department_id):
        return self.organization.get(department_id)

    def save_department(self, department):
        return self.organization.save(department)

    def teams(self):
        return self.organization.teams()

    def get_team(self, team_id):
        return self.organization.get_team(team_id)

    def save_team(self, team):
        return self.organization.save_team(team)


class HRRepository:
    def __init__(self):
        self._tenants: dict[UUID, HRTenantRepository] = {}

    def for_tenant(self, tenant_id: UUID) -> HRTenantRepository:
        # Called under the host authentication coordination lock.
        repository = self._tenants.get(tenant_id)
        if repository is None:
            repository = self._tenants[tenant_id] = HRTenantRepository()
        return repository

    def find_tenant(self, tenant_id: UUID) -> HRTenantRepository | None:
        return self._tenants.get(tenant_id)
