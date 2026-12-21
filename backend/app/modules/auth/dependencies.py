from fastapi import Depends, Request

from app.modules.auth.repositories import UserRepository
from app.modules.auth.coordination import coordinate_auth
from app.modules.auth.services import AuthService
from app.core.config import Settings, get_settings

from app.modules.auth.session_repository import (
    SessionRepository,
)

from app.modules.auth.session_service import (
    SessionService,
)
from uuid import UUID

from fastapi import HTTPException
from fastapi.security import (
    HTTPBearer,
    HTTPAuthorizationCredentials,
)

from app.core.tokens import decode_access_token
from app.modules.auth.models import User
from app.modules.auth.enums import UserRole, UserStatus
from app.modules.auth.password_service import PasswordService


def get_user_repository(request: Request) -> UserRepository:
    return request.app.state.user_repository


def get_auth_service(
    repository: UserRepository = Depends(get_user_repository), request: Request = None,
) -> AuthService:
    account_eligible = request.app.state.settings_service.employee_auth_allowed if request is not None else None
    return AuthService(repository, account_eligible)

def get_session_repository(
    request: Request,
) -> SessionRepository:

    return request.app.state.session_repository


def get_session_service(
    request: Request,
    repository: SessionRepository = Depends(
        get_session_repository
    ),
    settings: Settings = Depends(get_settings),
) -> SessionService:

    return SessionService(
        repository, settings, request.app.state.company_service.allows_access,
        request.app.state.settings_service.employee_auth_allowed,
        request.app.state.security_policies,
        request.app.state.company_service.is_subscription_expired,
    )

bearer_scheme = HTTPBearer(auto_error=False)


@coordinate_auth
def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
    users: UserRepository = Depends(get_user_repository),
    sessions: SessionRepository = Depends(
        get_session_repository
    ),
    settings: Settings = Depends(get_settings),
) -> User:
    return _resolve_user(request, credentials, users, sessions, settings)


@coordinate_auth
def get_current_or_renewal_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    users: UserRepository = Depends(get_user_repository),
    sessions: SessionRepository = Depends(get_session_repository),
    settings: Settings = Depends(get_settings),
) -> User:
    return _resolve_user(request, credentials, users, sessions, settings, allow_renewal=True)


def _resolve_user(request, credentials, users, sessions, settings, *, allow_renewal=False) -> User:
    unauthorized = HTTPException(
        status_code=401,
        detail="Invalid or expired session",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None:
        raise unauthorized

    try:
        payload = decode_access_token(
            credentials.credentials,
            settings,
            allow_renewal=allow_renewal,
        )
        renewal_only = payload["type"] == "renewal"

        user_id = UUID(payload["sub"])
        session_id = UUID(payload["sid"])

        tenant_id = (
            UUID(payload["tenant_id"])
            if payload["tenant_id"]
            else None
        )

    except (ValueError, KeyError, TypeError):
        raise unauthorized from None

    user = users.get_by_id(user_id, tenant_id)

    if user is None or user.status != UserStatus.ACTIVE:
        raise unauthorized

    if not user.mfa_enabled:
        raise unauthorized

    if not sessions.validate_and_touch(
        session_id,
        user_id,
        tenant_id,
        request.app.state.security_policies.effective(tenant_id).session_idle_minutes,
        renewal_only=renewal_only,
    ):
        raise unauthorized

    request.state.audit_actor = user
    companies = request.app.state.company_service
    if renewal_only:
        if not user.has_role(UserRole.COMPANY_ADMIN) or not companies.is_subscription_expired(tenant_id):
            raise unauthorized
    elif not companies.allows_access(tenant_id):
        raise unauthorized

    request.state.auth_session = (session_id, user_id, tenant_id)
    request.state.renewal_only = renewal_only
    return user


def require_super_admin(
    user: User = Depends(get_current_user),
) -> User:

    if (
        not user.has_role(UserRole.SUPER_ADMIN)
        or user.tenant_id is not None
    ):
        raise HTTPException(
            status_code=403,
            detail="Access denied",
        )

    return user


def get_password_service(
    request: Request,
    users: UserRepository = Depends(get_user_repository),
    settings: Settings = Depends(get_settings),
) -> PasswordService:

    return PasswordService(
        users,
        request.app.state.action_token_repository,
        settings,
        request.app.state.mfa_challenge_repository,
        request.app.state.settings_service.employee_auth_allowed,
        request.app.state.security_policies,
    )