from dataclasses import dataclass, field
from datetime import datetime, timedelta, UTC
from threading import RLock
from typing import Literal
from uuid import UUID, uuid4
from copy import deepcopy
from collections.abc import Callable

from app.core.tokens import (
    generate_refresh_token,
    hash_refresh_token,
)


TokenPurpose = Literal["invitation", "password_reset", "employee_mailbox"]


@dataclass(kw_only=True)
class ActionToken:
    user_id: UUID
    tenant_id: UUID | None
    purpose: TokenPurpose
    token_hash: str = field(repr=False)
    expires_at: datetime
    revision: UUID | None = None

    id: UUID = field(default_factory=uuid4)
    consumed_at: datetime | None = None
    revoked_at: datetime | None = None

    def is_active(self) -> bool:
        return (
            self.consumed_at is None
            and self.revoked_at is None
            and datetime.now(UTC) < self.expires_at
        )


class InMemoryActionTokenRepository:

    def __init__(self):
        self._tokens: dict[str, ActionToken] = {}
        self._lock = RLock()

    def issue(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        purpose: TokenPurpose,
        expires_in_minutes: int,
        *,
        revision: UUID | None = None,
    ) -> str:

        if expires_in_minutes <= 0:
            raise ValueError("Invalid token lifetime")

        raw_token = generate_refresh_token()
        token_hash = hash_refresh_token(raw_token)

        with self._lock:
            now = datetime.now(UTC)

            for key, existing in list(self._tokens.items()):
                if existing.expires_at <= now:
                    del self._tokens[key]
                    continue
                if (
                    existing.user_id == user_id
                    and existing.tenant_id == tenant_id
                    and existing.purpose == purpose
                    and existing.is_active()
                ):
                    existing.revoked_at = now

            self._tokens[token_hash] = ActionToken(
                user_id=user_id,
                tenant_id=tenant_id,
                purpose=purpose,
                revision=revision,
                token_hash=token_hash,
                expires_at=now + timedelta(
                    minutes=expires_in_minutes
                ),
            )

        return raw_token

    def consume(
        self,
        raw_token: str,
        purpose: TokenPurpose,
        *,
        eligible: Callable[[ActionToken], bool] | None = None,
    ) -> ActionToken | None:

        token_hash = hash_refresh_token(raw_token)

        with self._lock:
            token = self._tokens.get(token_hash)

            if (
                token is None
                or token.purpose != purpose
                or not token.is_active()
            ):
                return None

            if eligible is not None and not eligible(deepcopy(token)):
                return None
            if not token.is_active():
                return None
            token.consumed_at = datetime.now(UTC)

            return deepcopy(token)

    def revoke_all(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
    ) -> int:

        return self._revoke(user_id, tenant_id, mailbox=False)

    def revoke_employee_mailbox(self, tenant_id: UUID, employee_id: UUID) -> None:
        self._revoke(employee_id, tenant_id, mailbox=True)

    def _revoke(self, user_id: UUID, tenant_id: UUID | None, *, mailbox: bool) -> int:
        with self._lock:
            count = 0
            now = datetime.now(UTC)

            for token in self._tokens.values():
                if (
                    token.user_id == user_id
                    and token.tenant_id == tenant_id
                    and (token.purpose == "employee_mailbox") == mailbox
                    and token.is_active()
                ):
                    token.revoked_at = now
                    count += 1

            return count
