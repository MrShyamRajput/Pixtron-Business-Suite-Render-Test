from collections.abc import Callable
from uuid import UUID

from app.core.config import Settings
from app.core.security import hash_password

from app.modules.auth.repositories import UserRepository
from app.modules.auth.action_tokens import (
    ActionToken, InMemoryActionTokenRepository,
)
from app.modules.auth.enums import UserStatus
from app.modules.auth.mfa_challenges import InMemoryMFAChallengeRepository
from app.modules.auth.session_repository import SessionRepository
from app.shared.email_service import EmailDeliveryError, EmailService
from app.core.security import verify_password
from app.modules.auth.models import User
from app.modules.settings.security_policy import SecurityPolicies


class PasswordService:

    def __init__(
        self,
        users: UserRepository,
        tokens: InMemoryActionTokenRepository,
        settings: Settings,
        challenges: InMemoryMFAChallengeRepository | None = None,
        employee_eligible: Callable[[User], bool] | None = None,
        security_policies: SecurityPolicies | None = None,
    ):
        self.users = users
        self.tokens = tokens
        self.settings = settings
        self.challenges = challenges
        self.employee_eligible = employee_eligible
        self.security_policies = security_policies

    def _employee_active(self, user: User) -> bool:
        return user.employee_id is None or (self.employee_eligible is not None and self.employee_eligible(user))

    def _token_employee_active(self, action: ActionToken, password: str) -> bool:
        user = self.users.get_by_id(action.user_id, action.tenant_id)
        if user is None or not self._employee_active(user):
            return False
        self.validate_password(password, user.tenant_id)
        return True

    def validate_password(self, password: str, tenant_id: UUID | None = None) -> None:
        minimum = self.settings.PASSWORD_MIN_LENGTH
        if self.security_policies is not None:
            minimum = self.security_policies.effective(tenant_id).password_min_length
        maximum = self.settings.PASSWORD_MAX_LENGTH
        if not minimum <= len(password) <= maximum:
            raise ValueError(f"Password must contain {minimum} to {maximum} characters")

    def setup_password(
        self,
        token: str,
        password: str,
    ) -> User | None:

        self.validate_password(password)

        password_hash = hash_password(password)

        action = self.tokens.consume(
            token, "invitation", eligible=lambda action: self._token_employee_active(action, password),
        )

        if action is None:
            raise ValueError("Invalid or expired invitation")

        activated = self.users.activate_invited_user(
            action.user_id,
            action.tenant_id,
            password_hash,
        )

        if not activated:
            raise ValueError("Invalid or expired invitation")
        return self.users.get_by_id(action.user_id, action.tenant_id)

    def forgot_password(
        self,
        email: str,
        email_service: EmailService,
    ) -> None:

        user = self.users.get_by_email(
            email.strip().lower()
        )

        if (
            user is None
            or user.status != UserStatus.ACTIVE
            or not user.password_hash
            or not self._employee_active(user)
        ):
            return

        token = self.tokens.issue(
            user.id,
            user.tenant_id,
            "password_reset",
            self.settings.PASSWORD_RESET_EXPIRE_MINUTES,
        )

        try:
            email_service.send(
                user.email,
                "Pixtron Password Reset",
                email_service.reset_body(token, f"{self.settings.API_V1_PREFIX}/auth/password/reset"),
            )
        except EmailDeliveryError:
            self.tokens.consume(token, "password_reset")
            raise

    def reset_password(
        self,
        token: str,
        password: str,
        sessions: SessionRepository,
    ) -> User:

        self.validate_password(password)

        action = self.tokens.consume(
            token, "password_reset", eligible=lambda action: self._token_employee_active(action, password),
        )

        if action is None:
            raise ValueError("Invalid or expired reset token")

        user = self.users.get_by_id(
            action.user_id,
            action.tenant_id,
        )

        if (
            user is None
            or user.status != UserStatus.ACTIVE
            or not user.password_hash
            or not self._employee_active(user)
        ):
            raise ValueError("Invalid or expired reset token")

        updated = self.users.replace_password(
            user.id,
            user.tenant_id,
            user.password_hash,
            hash_password(password),
        )

        if not updated:
            raise ValueError("Password reset failed")

        self._invalidate_credentials(user, sessions, "password_reset")
        return user

    def change_password(
        self,
        user: User,
        current_password: str,
        new_password: str,
        sessions: SessionRepository,
    ) -> None:

        self.validate_password(new_password, user.tenant_id)

        stored = self.users.get_by_id(
            user.id,
            user.tenant_id,
        )

        if (
            stored is None
            or stored.status != UserStatus.ACTIVE
            or not stored.password_hash
            or not self._employee_active(stored)
            or not verify_password(
                current_password,
                stored.password_hash,
            )
        ):
            raise ValueError("Invalid current password")

        if verify_password(
            new_password,
            stored.password_hash,
        ):
            raise ValueError(
                "New password must be different"
            )

        updated = self.users.replace_password(
            stored.id,
            stored.tenant_id,
            stored.password_hash,
            hash_password(new_password),
        )

        if not updated:
            raise ValueError("Password change failed")

        self._invalidate_credentials(stored, sessions, "password_changed")

    def _invalidate_credentials(self, user: User, sessions: SessionRepository, reason: str):
        sessions.revoke_all(user.id, user.tenant_id, reason)
        self.tokens.revoke_all(user.id, user.tenant_id)
        if self.challenges is not None:
            self.challenges.invalidate_for_user(user.id, user.tenant_id)