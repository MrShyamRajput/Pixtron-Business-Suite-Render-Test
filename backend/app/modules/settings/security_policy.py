from dataclasses import asdict, dataclass
from uuid import UUID

from app.core.config import Settings
from app.modules.auth.session_repository import SessionRepository


@dataclass(frozen=True)
class SecurityLimits:
    password_min_length: int
    session_idle_minutes: int
    session_max_hours: int


class SecurityPolicies:
    """Policy mutations and enforcement run under the application's auth lock."""

    def __init__(self, settings: Settings, sessions: SessionRepository):
        self.settings = settings
        self.sessions = sessions
        self._overrides: dict[UUID, dict[str, int]] = {}

    def defaults(self) -> SecurityLimits:
        return SecurityLimits(
            password_min_length=max(12, self.settings.PASSWORD_MIN_LENGTH),
            session_idle_minutes=self.settings.SESSION_IDLE_MINUTES,
            session_max_hours=self.settings.SESSION_MAX_DAYS * 24,
        )

    def effective(self, tenant_id: UUID | None) -> SecurityLimits:
        overrides = self._overrides.get(tenant_id, {}) if tenant_id is not None else {}
        return SecurityLimits(**(asdict(self.defaults()) | overrides))

    def bounds(self) -> dict[str, tuple[int, int]]:
        defaults = self.defaults()
        return {
            "password_min_length": (defaults.password_min_length, min(128, self.settings.PASSWORD_MAX_LENGTH)),
            "session_idle_minutes": (1, defaults.session_idle_minutes),
            "session_max_hours": (1, defaults.session_max_hours),
        }

    def update(self, tenant_id: UUID, changes: dict[str, int | None]) -> None:
        overrides = self._overrides.get(tenant_id, {}).copy()
        for field, value in changes.items():
            lower, upper = self.bounds()[field]
            if value is None:
                overrides.pop(field, None)
            elif not lower <= value <= upper:
                raise ValueError(f"{field} must be between {lower} and {upper}")
            else:
                overrides[field] = value

        previous = self.effective(tenant_id)
        updated = SecurityLimits(**(asdict(self.defaults()) | overrides))
        if (previous.session_idle_minutes, previous.session_max_hours) != (
            updated.session_idle_minutes, updated.session_max_hours,
        ):
            # Evaluate the old limit too, so relaxing it cannot restore an idle session.
            self.sessions.enforce_tenant_limits(
                tenant_id, min(previous.session_idle_minutes, updated.session_idle_minutes),
                min(previous.session_max_hours, updated.session_max_hours),
            )
        self._overrides[tenant_id] = overrides

    def describe(self, tenant_id: UUID | None) -> dict:
        settings = self.settings
        readonly = {
            "mfa_required": True,
            "password_max_length": min(128, settings.PASSWORD_MAX_LENGTH),
            "max_login_attempts": settings.MAX_LOGIN_ATTEMPTS,
            "account_lockout_minutes": settings.ACCOUNT_LOCKOUT_MINUTES,
            "max_mfa_attempts": settings.MAX_MFA_ATTEMPTS,
            "mfa_failure_window_minutes": settings.MFA_FAILURE_WINDOW_MINUTES,
            "mfa_challenge_expire_minutes": settings.MFA_CHALLENGE_EXPIRE_MINUTES,
            "password_rate_window_minutes": settings.PASSWORD_RATE_WINDOW_MINUTES,
            "password_forgot_email_limit": settings.PASSWORD_FORGOT_EMAIL_LIMIT,
            "password_forgot_ip_limit": settings.PASSWORD_FORGOT_IP_LIMIT,
            "password_setup_ip_limit": settings.PASSWORD_SETUP_IP_LIMIT,
            "password_reset_ip_limit": settings.PASSWORD_RESET_IP_LIMIT,
            "password_change_user_limit": settings.PASSWORD_CHANGE_USER_LIMIT,
            "access_token_expire_minutes": settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            "password_reset_expire_minutes": settings.PASSWORD_RESET_EXPIRE_MINUTES,
            "invitation_expire_hours": settings.INVITATION_EXPIRE_HOURS,
            "refresh_rotation": True,
        }
        return {
            "effective": asdict(self.effective(tenant_id)) | readonly,
            "defaults": asdict(self.defaults()),
            "editable_bounds": {field: {"min": lo, "max": hi} for field, (lo, hi) in self.bounds().items()},
        }
