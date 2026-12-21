from uuid import UUID

from collections.abc import Callable

from app.modules.hr.employees.schemas import EmploymentStatus
from app.modules.hr.repository import HRRepository
from app.modules.settings.hr import EmployeeMembership, TeamMembership


def employee_is_eligible(employee) -> bool:
    return not employee.archived and employee.employmentStatus in {
        EmploymentStatus.ACTIVE, EmploymentStatus.ON_LEAVE,
    }


class HRDirectoryAdapter:
    def __init__(self, repository: HRRepository, lock, verified_email: Callable[[UUID, UUID], str | None]):
        self.repository = repository
        self.lock = lock
        self.verified_email = verified_email

    def get_membership(self, tenant_id: UUID, employee_id: UUID) -> EmployeeMembership | None:
        with self.lock:
            repository = self.repository.find_tenant(tenant_id)
            employee = repository.get_employee(employee_id) if repository else None
            if employee is None:
                return None
            active = employee_is_eligible(employee)
            department = repository.get_department(employee.departmentId)
            department_ids = frozenset({department.id}) if active and department and not department.archived else frozenset()
            team_ids = frozenset(
                team.id for team in repository.teams()
                if team.departmentId in department_ids and employee.id in team.employeeIds
                and not team.archived and team.status == "Active"
            )
            return EmployeeMembership(
                tenant_id=tenant_id, employee_id=employee_id, active=active,
                login_email=self.verified_email(tenant_id, employee_id),
                team_ids=team_ids, department_ids=department_ids,
            )

    def get_team(self, tenant_id: UUID, team_id: UUID) -> TeamMembership | None:
        with self.lock:
            repository = self.repository.find_tenant(tenant_id)
            team = repository.get_team(team_id) if repository else None
            if team is None:
                return None
            department = repository.get_department(team.departmentId)
            return TeamMembership(
                tenant_id=tenant_id, team_id=team_id,
                active=not team.archived and team.status == "Active"
                and department is not None and not department.archived,
            )
