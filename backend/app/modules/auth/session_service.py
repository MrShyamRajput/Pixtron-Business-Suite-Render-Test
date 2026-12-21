from collections.abc import Callable
from datetime import datetime, timedelta, UTC
from uuid import UUID

from app.core.config import Settings

from app.core.tokens import (
    create_access_token,
    generate_refresh_token,
    hash_refresh_token,
)

from app.modules.auth.models import User
from app.modules.auth.enums import UserRole, UserStatus
from app.modules.auth.sessions import AuthSession
from app.modules.auth.schemas import LoginResponse

from app.modules.auth.session_repository import (
    SessionRepository,
)
from app.modules.auth.repositories import UserRepository
from app.modules.auth.schemas import RefreshRequest
from app.modules.settings.security_policy import SecurityPolicies


class SessionService:

    def __init__(
        self,
        repository: SessionRepository,
        settings: Settings,
        tenant_access: Callable[[UUID | None], bool] | None = None,
        employee_eligible: Callable[[User], bool] | None = None,
        security_policies: SecurityPolicies | None = None,
        renewal_eligible: Callable[[UUID | None], bool] | None = None,
    ):
        self.repository = repository
        self.settings = settings
        self.tenant_access = tenant_access
        self.employee_eligible = employee_eligible
        self.security_policies = security_policies
        self.renewal_eligible = renewal_eligible

    def create_session(
        self,
        user: User,
        *, renewal_only: bool = False,
    ) -> LoginResponse:

        if user.status != UserStatus.ACTIVE:
            raise ValueError("Authentication unavailable")

        if not user.mfa_enabled:
            raise ValueError("MFA required")

        if renewal_only:
            if not user.has_role(UserRole.COMPANY_ADMIN) or self.renewal_eligible is None or not self.renewal_eligible(user.tenant_id):
                raise ValueError("Authentication unavailable")
        elif self.tenant_access is not None and not self.tenant_access(user.tenant_id):
            raise ValueError("Authentication unavailable")

        max_hours = self.settings.SESSION_MAX_DAYS * 24
        if self.security_policies is not None:
            max_hours = self.security_policies.effective(user.tenant_id).session_max_hours
        now = datetime.now(UTC)
        refresh_token = None if renewal_only else generate_refresh_token()
        lifetime = timedelta(hours=max_hours)
        if renewal_only:
            lifetime = min(lifetime, timedelta(minutes=self.settings.ACCESS_TOKEN_EXPIRE_MINUTES))

        session = AuthSession(
            user_id=user.id,
            tenant_id=user.tenant_id,
            refresh_token_hash=hash_refresh_token(refresh_token) if refresh_token is not None else None,
            renewal_only=renewal_only,
            created_at=now,
            last_activity_at=now,
            expires_at=now + lifetime,
        )

        access_token = create_access_token(
            user.id,
            user.tenant_id,
            session.id,
            self.settings,
            renewal_only=renewal_only,
        )

        self.repository.create(session)

        return LoginResponse(
            next_step="renewal_authenticated" if renewal_only else "authenticated",
            access_token=access_token,
            refresh_token=refresh_token,
            expires_in=(
                self.settings.ACCESS_TOKEN_EXPIRE_MINUTES
                * 60
            ),
        )

    def refresh(
        self,
        request: RefreshRequest,
        users: UserRepository,
    ) -> LoginResponse:

        user = users.get_by_id(
            request.user_id,
            request.tenant_id,
        )

        if user is None or user.status != UserStatus.ACTIVE:
            raise ValueError("Invalid session")

        if not user.mfa_enabled or (
            user.employee_id is not None and self.employee_eligible is not None and not self.employee_eligible(user)
        ):
            raise ValueError("Invalid session")

        if self.tenant_access is not None and not self.tenant_access(user.tenant_id):
            raise ValueError("Invalid session")

        idle = self.settings.SESSION_IDLE_MINUTES
        if self.security_policies is not None:
            idle = self.security_policies.effective(user.tenant_id).session_idle_minutes
        new_token = generate_refresh_token()

        rotated = self.repository.rotate_refresh_token(
            request.session_id,
            user.id,
            user.tenant_id,
            hash_refresh_token(
                request.refresh_token.get_secret_value()
            ),
            hash_refresh_token(new_token),
            idle,
        )

        if not rotated:
            raise ValueError("Invalid session")

        return LoginResponse(
            next_step="authenticated",
            access_token=create_access_token(
                user.id,
                user.tenant_id,
                request.session_id,
                self.settings,
            ),
            refresh_token=new_token,
            expires_in=(
                self.settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
            ),
        )