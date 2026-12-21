from dataclasses import dataclass, field
from enum import StrEnum
from uuid import UUID, uuid4


class DataScope(StrEnum):
    OWN = "own"
    TEAM = "team"
    DEPARTMENT = "department"
    COMPANY = "company"


@dataclass(frozen=True, kw_only=True)
class PermissionDefinition:
    module: str
    feature: str
    action: str
    scopes: frozenset[DataScope]
    protected: bool = False
    platform: bool = False
    requires_module: bool = True
    id: UUID = field(default_factory=uuid4)

    @property
    def key(self) -> tuple[str, str, str]:
        return self.module, self.feature, self.action


@dataclass(frozen=True, kw_only=True)
class Role:
    tenant_id: UUID | None
    code: str
    name: str
    protected: bool
    id: UUID = field(default_factory=uuid4)
