from dataclasses import dataclass, field
from datetime import datetime, UTC
from uuid import UUID, uuid4


@dataclass(kw_only=True)
class AuthSession:
    user_id: UUID
    tenant_id: UUID | None
    refresh_token_hash: str | None = field(repr=False)
    renewal_only: bool = False
    expires_at: datetime

    id: UUID = field(default_factory=uuid4)
    management_id: UUID = field(default_factory=uuid4)

    created_at: datetime = field(
        default_factory=lambda: datetime.now(UTC)
    )

    last_activity_at: datetime = field(
        default_factory=lambda: datetime.now(UTC)
    )

    revoked_at: datetime | None = None
    revocation_reason: str | None = None

    used_refresh_token_hashes: set[str] = field(
        default_factory=set,
        repr=False,
    )

    def is_active(self, idle_minutes: int) -> bool:
        now = datetime.now(UTC)

        if self.revoked_at is not None:
            return False

        if now >= self.expires_at:
            return False

        idle_seconds = (
            now - self.last_activity_at
        ).total_seconds()

        return idle_seconds < idle_minutes * 60