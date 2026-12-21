from dataclasses import dataclass
from datetime import datetime, timedelta, UTC
from threading import RLock


@dataclass
class LoginAttempt:
    failed_attempts: int = 0
    locked_until: datetime | None = None


class InMemoryLoginAttemptRepository:

    def __init__(self):
        self._attempts: dict[str, LoginAttempt] = {}
        self._lock = RLock()

    def is_locked(self, email: str) -> bool:
        email = email.strip().lower()

        with self._lock:
            attempt = self._attempts.get(email)

            if not attempt or not attempt.locked_until:
                return False

            if datetime.now(UTC) >= attempt.locked_until:
                self._attempts.pop(email, None)
                return False

            return True

    def record_failure(
        self,
        email: str,
        max_attempts: int,
        lockout_minutes: int,
    ) -> None:

        email = email.strip().lower()

        with self._lock:
            now = datetime.now(UTC)
            for key, existing in list(self._attempts.items()):
                if existing.locked_until is not None and existing.locked_until <= now:
                    del self._attempts[key]
            if self.is_locked(email):
                return

            attempt = self._attempts.setdefault(
                email, LoginAttempt()
            )

            attempt.failed_attempts += 1

            if attempt.failed_attempts >= max_attempts:
                attempt.locked_until = (
                    datetime.now(UTC)
                    + timedelta(minutes=lockout_minutes)
                )

    def reset(self, email: str) -> None:
        email = email.strip().lower()

        with self._lock:
            self._attempts.pop(email, None)