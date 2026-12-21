from dataclasses import dataclass
from typing import Protocol
from uuid import UUID


@dataclass(frozen=True, kw_only=True)
class EmployeeMembership:
    tenant_id: UUID
    employee_id: UUID
    active: bool
    login_email: str | None = None
    team_ids: frozenset[UUID] = frozenset()
    department_ids: frozenset[UUID] = frozenset()


@dataclass(frozen=True, kw_only=True)
class TeamMembership:
    tenant_id: UUID
    team_id: UUID
    active: bool


class HRDirectory(Protocol):
    def get_membership(self, tenant_id: UUID, employee_id: UUID) -> EmployeeMembership | None: ...
    def get_team(self, tenant_id: UUID, team_id: UUID) -> TeamMembership | None: ...


class EmployeeAccountLifecycle(Protocol):
    def link_employee(self, tenant_id: UUID, user_id: UUID, employee_id: UUID) -> None: ...
    def employee_deactivated(self, tenant_id: UUID, employee_id: UUID) -> None: ...
