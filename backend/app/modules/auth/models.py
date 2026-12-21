from dataclasses import dataclass, field
from datetime import datetime, UTC
from uuid import UUID, uuid4

from app.modules.auth.enums import UserRole, UserStatus


@dataclass(kw_only=True)
class User:
    name: str
    email: str
    role: str
    roles: frozenset[str] = field(default_factory=frozenset, init=False)

    id: UUID = field(default_factory=uuid4)
    tenant_id: UUID | None = None
    phone: str | None = None
    employee_id: UUID | None = None

    password_hash: str | None = field(default=None, repr=False)
    status: UserStatus = UserStatus.INVITED

    mfa_enabled: bool = False
    mfa_secret: str | None = field(default=None, repr=False)
    mfa_last_used_step: int | None = None

    created_at: datetime = field(
        default_factory=lambda: datetime.now(UTC)
    )
    updated_at: datetime = field(
        default_factory=lambda: datetime.now(UTC)
    )

    @property
    def role_codes(self) -> frozenset[str]:
        return self.roles or frozenset({self.role})

    def has_role(self, role: str) -> bool:
        return role in self.role_codes

    def __post_init__(self):
        self.email = self.email.strip().lower()

        if self.role == UserRole.SUPER_ADMIN:
            if self.tenant_id is not None:
                raise ValueError(
                    "Super Admin cannot belong to a tenant"
                )
        elif self.tenant_id is None:
            raise ValueError(
                "Tenant users must belong to a company"
            )