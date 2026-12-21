from copy import deepcopy
from dataclasses import dataclass, field
from datetime import datetime, timedelta, UTC
from threading import RLock
from typing import Literal
from uuid import UUID, uuid4

from app.modules.auth.rate_limits import InMemoryRateLimits


@dataclass(kw_only=True)
class MFAChallenge:
    user_id: UUID
    tenant_id: UUID | None
    purpose: Literal["enrollment", "verification"]
    expires_at: datetime
    renewal_only: bool = False

    id: UUID = field(default_factory=uuid4)
    failed_attempts: int = 0
    consumed: bool = False
    enrollment_secret: str | None = field(
        default=None,
        repr=False,
    )


class InMemoryMFAChallengeRepository:

    def __init__(self):
        self._challenges: dict[UUID, MFAChallenge] = {}
        self._lock = RLock()
        self.failures = InMemoryRateLimits()

    def create(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        purpose: Literal["enrollment", "verification"],
        expire_minutes: int,
        *, renewal_only: bool = False,
    ) -> MFAChallenge:

        challenge = MFAChallenge(
            user_id=user_id,
            tenant_id=tenant_id,
            purpose=purpose,
            renewal_only=renewal_only,
            expires_at=datetime.now(UTC)
            + timedelta(minutes=expire_minutes),
        )

        with self._lock:
            for key, existing in list(self._challenges.items()):
                if existing.expires_at <= datetime.now(UTC):
                    del self._challenges[key]
            self._challenges[challenge.id] = challenge

        return deepcopy(challenge)

    def get_active(
        self,
        challenge_id: UUID,
    ) -> MFAChallenge | None:

        with self._lock:
            challenge = self._challenges.get(challenge_id)

            if (
                challenge is None
                or challenge.consumed
                or datetime.now(UTC) >= challenge.expires_at
            ):
                return None

            return deepcopy(challenge)

    def record_failure(
        self,
        challenge_id: UUID,
        max_attempts: int,
    ) -> None:

        with self._lock:
            if self.get_active(challenge_id) is None:
                return

            challenge = self._challenges[challenge_id]
            challenge.failed_attempts += 1

            if challenge.failed_attempts >= max_attempts:
                challenge.consumed = True

    def invalidate_for_user(self, user_id: UUID, tenant_id: UUID | None) -> None:
        with self._lock:
            for challenge in self._challenges.values():
                if challenge.user_id == user_id and challenge.tenant_id == tenant_id:
                    challenge.consumed = True
                    challenge.enrollment_secret = None

    def invalidate_for_tenant(self, tenant_id: UUID) -> None:
        with self._lock:
            for challenge in self._challenges.values():
                if challenge.tenant_id == tenant_id:
                    challenge.consumed = True
                    challenge.enrollment_secret = None

    def consume(self, challenge_id: UUID) -> bool:

        with self._lock:
            if self.get_active(challenge_id) is None:
                return False

            self._challenges[challenge_id].consumed = True

            return True

    def get_or_set_enrollment_secret(
        self,
        challenge_id: UUID,
        secret: str,
    ) -> str:

        with self._lock:
            challenge = self.get_active(challenge_id)

            if (
                challenge is None
                or challenge.purpose != "enrollment"
            ):
                raise ValueError("Invalid MFA challenge")

            stored = self._challenges[challenge_id]

            if stored.enrollment_secret is None:
                stored.enrollment_secret = secret

            return stored.enrollment_secret