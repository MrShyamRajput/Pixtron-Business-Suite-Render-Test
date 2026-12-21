from collections.abc import Callable, Iterable
from dataclasses import dataclass
from typing import TypeVar
from uuid import UUID

from fastapi import HTTPException

from app.modules.auth.models import User
from app.modules.settings.hr import EmployeeMembership, HRDirectory
from app.modules.settings.models import DataScope


Record = TypeVar("Record")


@dataclass(frozen=True, kw_only=True)
class ResourceScope:
    tenant_id: UUID
    owner_user_id: UUID | None = None
    employee_id: UUID | None = None


def active_membership(
    directory: HRDirectory | None, tenant_id: UUID, employee_id: UUID | None,
) -> EmployeeMembership | None:
    if directory is None or employee_id is None:
        return None
    membership = directory.get_membership(tenant_id, employee_id)
    if (
        membership is None or not membership.active
        or membership.tenant_id != tenant_id or membership.employee_id != employee_id
    ):
        return None
    return membership


@dataclass(frozen=True)
class ScopeAccess:
    actor: User
    scopes: frozenset[DataScope]
    directory: HRDirectory | None

    def allows(self, resource: ResourceScope) -> bool:
        tenant_id = self.actor.tenant_id
        if tenant_id is None or tenant_id != resource.tenant_id:
            return False
        if DataScope.COMPANY in self.scopes:
            return True
        if DataScope.OWN in self.scopes and resource.owner_user_id == self.actor.id:
            return True
        if not self.scopes.intersection({DataScope.TEAM, DataScope.DEPARTMENT}):
            return False

        actor = active_membership(self.directory, tenant_id, self.actor.employee_id)
        subject = active_membership(self.directory, tenant_id, resource.employee_id)
        if actor is None or subject is None:
            return False
        return (
            DataScope.TEAM in self.scopes and bool(actor.team_ids & subject.team_ids)
            or DataScope.DEPARTMENT in self.scopes and bool(actor.department_ids & subject.department_ids)
        )

    def require(self, resource: ResourceScope) -> None:
        if not self.allows(resource):
            raise HTTPException(403, "Resource outside permitted scope")

    def filter(self, records: Iterable[Record], describe: Callable[[Record], ResourceScope]) -> list[Record]:
        return [record for record in records if self.allows(describe(record))]
