from abc import ABC, abstractmethod
from copy import deepcopy
from datetime import datetime, timedelta, UTC
from threading import RLock
from uuid import UUID
import hmac
from app.modules.auth.sessions import AuthSession


class SessionRepository(ABC):

    @abstractmethod
    def create(self, session: AuthSession) -> AuthSession:
        pass

    @abstractmethod
    def list_active(self, tenant_id: UUID | None, idle_minutes: int) -> list[AuthSession]:
        pass

    @abstractmethod
    def find_active(self, tenant_id: UUID | None, management_id: UUID, idle_minutes: int) -> AuthSession | None:
        pass

    @abstractmethod
    def enforce_tenant_limits(self, tenant_id: UUID, idle_minutes: int, max_hours: int) -> None:
        pass

    @abstractmethod
    def get_by_id(
        self,
        session_id: UUID,
        user_id: UUID,
        tenant_id: UUID | None,
    ) -> AuthSession | None:
        pass

    @abstractmethod
    def revoke(
        self,
        session_id: UUID,
        user_id: UUID,
        tenant_id: UUID | None,
        reason: str,
    ) -> bool:
        pass

    @abstractmethod
    def revoke_all(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        reason: str,
    ) -> int:
        pass

    @abstractmethod
    def revoke_tenant(self, tenant_id: UUID, reason: str) -> None:
        pass

    @abstractmethod
    def rotate_refresh_token(
        self,
        session_id: UUID,
        user_id: UUID,
        tenant_id: UUID | None,
        current_hash: str,
        new_hash: str,
        idle_minutes: int,
    ) -> bool:
        pass

    @abstractmethod
    def validate_and_touch(
        self,
        session_id: UUID,
        user_id: UUID,
        tenant_id: UUID | None,
        idle_minutes: int,
        *, renewal_only: bool = False,
    ) -> bool:
        pass

class InMemorySessionRepository(SessionRepository):

    def __init__(self):
        self._sessions: dict[UUID, AuthSession] = {}
        self._lock = RLock()

    def create(self, session: AuthSession) -> AuthSession:

        with self._lock:
            now = datetime.now(UTC)
            for key, existing in list(self._sessions.items()):
                if existing.expires_at <= now:
                    del self._sessions[key]
            if session.id in self._sessions or any(
                existing.management_id == session.management_id for existing in self._sessions.values()
            ):
                raise ValueError("Session already exists")

            self._sessions[session.id] = deepcopy(session)

            return deepcopy(session)

    def list_active(self, tenant_id: UUID | None, idle_minutes: int) -> list[AuthSession]:
        with self._lock:
            return [
                deepcopy(session) for session in self._sessions.values()
                if session.tenant_id == tenant_id and not session.renewal_only and session.is_active(idle_minutes)
            ]

    def find_active(self, tenant_id: UUID | None, management_id: UUID, idle_minutes: int) -> AuthSession | None:
        with self._lock:
            return next((
                deepcopy(session) for session in self._sessions.values()
                if session.tenant_id == tenant_id and not session.renewal_only and session.management_id == management_id
                and session.is_active(idle_minutes)
            ), None)

    def enforce_tenant_limits(self, tenant_id: UUID, idle_minutes: int, max_hours: int) -> None:
        duration = timedelta(hours=max_hours)
        with self._lock:
            now = datetime.now(UTC)
            for session in self._sessions.values():
                if session.tenant_id != tenant_id or session.revoked_at is not None:
                    continue
                session.expires_at = min(session.expires_at, session.created_at + duration)
                if not session.is_active(idle_minutes):
                    session.revoked_at = now
                    session.revocation_reason = "security_policy"

    def get_by_id(
        self,
        session_id: UUID,
        user_id: UUID,
        tenant_id: UUID | None,
    ) -> AuthSession | None:

        with self._lock:
            session = self._sessions.get(session_id)

            if (
                session is None
                or session.user_id != user_id
                or session.tenant_id != tenant_id
            ):
                return None

            return deepcopy(session)

    def revoke(
        self,
        session_id: UUID,
        user_id: UUID,
        tenant_id: UUID | None,
        reason: str,
    ) -> bool:

        with self._lock:
            session = self._sessions.get(session_id)

            if (
                session is None
                or session.user_id != user_id
                or session.tenant_id != tenant_id
                or session.revoked_at is not None
            ):
                return False

            session.revoked_at = datetime.now(UTC)
            session.revocation_reason = reason

            return True

    def revoke_all(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        reason: str,
    ) -> int:

        with self._lock:
            count = 0
            now = datetime.now(UTC)

            for session in self._sessions.values():
                if (
                    session.user_id == user_id
                    and session.tenant_id == tenant_id
                    and session.revoked_at is None
                ):
                    session.revoked_at = now
                    session.revocation_reason = reason
                    count += 1

            return count

    def revoke_tenant(self, tenant_id: UUID, reason: str) -> None:
        with self._lock:
            now = datetime.now(UTC)
            for session in self._sessions.values():
                if session.tenant_id == tenant_id and session.revoked_at is None:
                    session.revoked_at = now
                    session.revocation_reason = reason

    def rotate_refresh_token(
        self,
        session_id: UUID,
        user_id: UUID,
        tenant_id: UUID | None,
        current_hash: str,
        new_hash: str,
        idle_minutes: int,
    ) -> bool:

        with self._lock:
            session = self._sessions.get(session_id)

            if (
                session is None
                or session.user_id != user_id
                or session.tenant_id != tenant_id
                or not session.is_active(idle_minutes)
            ):
                return False

            if session.renewal_only or session.refresh_token_hash is None:
                return False

            if current_hash in session.used_refresh_token_hashes:
                session.revoked_at = datetime.now(UTC)
                session.revocation_reason = "refresh_token_reuse"
                return False

            if not hmac.compare_digest(
                session.refresh_token_hash,
                current_hash,
            ):
                return False

            if (
                not new_hash
                or new_hash == current_hash
                or new_hash in session.used_refresh_token_hashes
            ):
                return False

            session.used_refresh_token_hashes.add(
                current_hash
            )

            session.refresh_token_hash = new_hash

            return True

    def validate_and_touch(
        self,
        session_id: UUID,
        user_id: UUID,
        tenant_id: UUID | None,
        idle_minutes: int,
        *, renewal_only: bool = False,
    ) -> bool:

        with self._lock:
            session = self._sessions.get(session_id)

            if (
                session is None
                or session.user_id != user_id
                or session.tenant_id != tenant_id
                or session.renewal_only != renewal_only
                or not session.is_active(idle_minutes)
            ):
                return False

            session.last_activity_at = datetime.now(UTC)

            return True