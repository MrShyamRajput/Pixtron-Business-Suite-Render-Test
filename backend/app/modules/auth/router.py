from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request

from app.core.config import Settings, get_settings
from app.core.tokens import decode_access_token

from app.modules.auth.dependencies import (
    get_auth_service,
    get_current_user,
    get_current_or_renewal_user,
    get_session_service,
    get_session_repository,
    get_user_repository,
    get_password_service,
)

from app.modules.auth.schemas import (
    LoginRequest,
    LoginResponse,
    MFAEnrollmentRequest,
    MFAEnrollmentResponse,
    MFAVerificationRequest,
    RefreshRequest,
    PasswordSetupRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    ChangePasswordRequest,
)

from app.modules.auth.api_security import AuthRoute
from app.shared.email_service import EmailDeliveryError
from app.modules.auth.coordination import coordinate_auth
from app.modules.auth.services import AuthService, MFAThrottled
from app.modules.auth.session_service import SessionService
from app.modules.auth.session_repository import SessionRepository
from app.modules.auth.repositories import UserRepository
from app.modules.auth.models import User
from app.modules.auth.password_service import PasswordService


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
    route_class=AuthRoute,
)


def challenge_actor(request: Request, challenge_id: UUID) -> User | None:
    challenge = request.app.state.mfa_challenge_repository.get_active(challenge_id)
    if challenge is None:
        return None
    return request.app.state.user_repository.get_by_id(challenge.user_id, challenge.tenant_id)


def direct_client(request: Request) -> str | None:
    return request.client.host if request.client else None


def take_password_attempt(request: Request, key, limit: int, settings: Settings) -> bool:
    return request.app.state.password_rate_limits.take(
        key, limit, settings.PASSWORD_RATE_WINDOW_MINUTES,
    )


def enforce_password_limit(request: Request, action: str, key, limit: int, settings: Settings):
    if not take_password_attempt(request, (action, key), limit, settings):
        record_audit(request, f"auth.password.{action}.throttled", "failure",
                     getattr(request.state, "audit_actor", None))
        raise HTTPException(429, "Too many requests")


def record_audit(
    request: Request,
    action: str,
    outcome: str,
    user: User | None = None,
):
    request.state.auth_audited = True
    request.app.state.audit_service.record(
        action=action,
        outcome=outcome,
        actor_id=user.id if user else None,
        tenant_id=user.tenant_id if user else None,
        resource_type="user",
        resource_id=user.id if user else None,
    )


@router.post("/login", response_model=LoginResponse)
@coordinate_auth
def login(
    body: LoginRequest,
    request: Request,
    auth: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
):
    try:
        result = auth.login(
            str(body.email),
            body.password.get_secret_value(),
            request.app.state.login_attempt_repository,
            request.app.state.mfa_challenge_repository,
            settings,
            request.app.state.company_service.is_active,
            request.app.state.company_service.is_subscription_expired,
        )

        record_audit(
            request,
            "auth.credentials_verified",
            "success",
            challenge_actor(request, result.challenge_id),
        )

        return result

    except ValueError:
        record_audit(request, "auth.login", "failure")

        raise HTTPException(
            401, "Authentication failed"
        ) from None


@router.post(
    "/mfa/enroll",
    response_model=MFAEnrollmentResponse,
)
@coordinate_auth
def enroll_mfa(
    body: MFAEnrollmentRequest,
    request: Request,
    auth: AuthService = Depends(get_auth_service),
):
    actor = challenge_actor(request, body.challenge_id)
    try:
        result = auth.enroll_mfa(
            body.challenge_id,
            request.app.state.mfa_challenge_repository,
        )

        record_audit(request, "auth.mfa.enroll", "success", actor)

        return result

    except ValueError:
        record_audit(request, "auth.mfa.enroll", "failure", actor)

        raise HTTPException(
            401, "Invalid MFA challenge"
        ) from None


@router.post(
    "/mfa/verify",
    response_model=LoginResponse,
)
@coordinate_auth
def verify_mfa(
    body: MFAVerificationRequest,
    request: Request,
    auth: AuthService = Depends(get_auth_service),
    sessions: SessionService = Depends(get_session_service),
    settings: Settings = Depends(get_settings),
    users: UserRepository = Depends(get_user_repository),
):
    actor = challenge_actor(request, body.challenge_id)
    try:
        result = auth.complete_login(
            body.challenge_id,
            body.code,
            request.app.state.mfa_challenge_repository,
            sessions,
            settings,
        )

        payload = decode_access_token(
            result.access_token,
            settings,
            allow_renewal=result.next_step == "renewal_authenticated",
        )

        tenant_id = (
            UUID(payload["tenant_id"])
            if payload["tenant_id"]
            else None
        )

        user = users.get_by_id(
            UUID(payload["sub"]),
            tenant_id,
        )

        record_audit(
            request,
            "auth.login",
            "success",
            user,
        )

        return result

    except ValueError as error:
        action = "auth.mfa.verify.throttled" if isinstance(error, MFAThrottled) else "auth.mfa.verify"
        record_audit(request, action, "failure", actor)

        raise HTTPException(
            401, "MFA verification failed"
        ) from None


@router.post("/refresh", response_model=LoginResponse)
@coordinate_auth
def refresh(
    body: RefreshRequest,
    request: Request,
    sessions: SessionService = Depends(get_session_service),
    users: UserRepository = Depends(get_user_repository),
):
    try:
        result = sessions.refresh(body, users)

        user = users.get_by_id(
            body.user_id,
            body.tenant_id,
        )

        record_audit(
            request,
            "auth.refresh",
            "success",
            user,
        )

        return result

    except ValueError:
        record_audit(request, "auth.refresh", "failure")

        raise HTTPException(
            401, "Invalid or expired session"
        ) from None


@router.get("/me")
def get_profile(
    user: User = Depends(get_current_user),
):
    return {
        "success": True,
        "data": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "roles": sorted(user.role_codes),
            "tenant_id": user.tenant_id,
            "employee_id": user.employee_id,
            "mfa_enabled": user.mfa_enabled,
        },
    }


@router.post("/logout")
@coordinate_auth
def logout(
    request: Request,
    user: User = Depends(get_current_or_renewal_user),
    sessions: SessionRepository = Depends(get_session_repository),
):
    sessions.revoke(
        request.state.auth_session[0],
        user.id,
        user.tenant_id,
        "logout",
    )

    record_audit(
        request,
        "auth.logout",
        "success",
        user,
    )

    return {
        "success": True,
        "message": "Logged out successfully",
    }


@router.post("/logout-all")
@coordinate_auth
def logout_all(
    request: Request,
    user: User = Depends(get_current_user),
    sessions: SessionRepository = Depends(
        get_session_repository
    ),
):
    count = sessions.revoke_all(
        user.id,
        user.tenant_id,
        "logout_all",
    )

    record_audit(
        request,
        "auth.logout_all",
        "success",
        user,
    )

    return {
        "success": True,
        "message": "All sessions revoked",
        "revoked_sessions": count,
    }


@router.post("/password/setup")
@coordinate_auth
def setup_password(
    body: PasswordSetupRequest,
    request: Request,
    service: PasswordService = Depends(get_password_service),
    settings: Settings = Depends(get_settings),
):
    client = direct_client(request)
    skip_throttle = (
        settings.APP_ENV == "development"
        and settings.DEV_SKIP_LOOPBACK_PASSWORD_SETUP_THROTTLE
        and client in {"127.0.0.1", "::1"}
    )
    if not skip_throttle:
        enforce_password_limit(request, "setup", client, settings.PASSWORD_SETUP_IP_LIMIT, settings)
    try:
        actor = service.setup_password(
            body.token.get_secret_value(),
            body.password.get_secret_value(),
        )

    except ValueError:
        record_audit(
            request,
            "auth.password.setup",
            "failure",
        )

        raise HTTPException(
            400, "Invalid invitation or password"
        ) from None

    record_audit(
        request,
        "auth.password.setup",
        "success",
        actor,
    )

    return {
        "success": True,
        "message": "Password setup completed",
    }


@router.post("/password/forgot")
@coordinate_auth
def forgot_password(
    body: ForgotPasswordRequest,
    request: Request,
    service: PasswordService = Depends(get_password_service),
    settings: Settings = Depends(get_settings),
):
    email = str(body.email).strip().lower()
    ip_allowed = take_password_attempt(
        request, ("forgot_ip", direct_client(request)), settings.PASSWORD_FORGOT_IP_LIMIT, settings,
    )
    email_allowed = ip_allowed and take_password_attempt(
        request, ("forgot_email", email), settings.PASSWORD_FORGOT_EMAIL_LIMIT, settings,
    )
    if email_allowed:
        try:
            service.forgot_password(email, request.app.state.email_service)
        except EmailDeliveryError:
            record_audit(request, "auth.password.forgot.delivery", "failure")
        else:
            record_audit(request, "auth.password.forgot", "success")
    else:
        record_audit(request, "auth.password.forgot.throttled", "failure")

    return {
        "success": True,
        "message": (
            "If the account exists, "
            "password reset instructions will be sent"
        ),
    }


@router.post("/password/reset")
@coordinate_auth
def reset_password(
    body: ResetPasswordRequest,
    request: Request,
    service: PasswordService = Depends(get_password_service),
    sessions: SessionRepository = Depends(
        get_session_repository
    ),
    settings: Settings = Depends(get_settings),
):
    enforce_password_limit(request, "reset", direct_client(request), settings.PASSWORD_RESET_IP_LIMIT, settings)
    try:
        actor = service.reset_password(
            body.token.get_secret_value(),
            body.password.get_secret_value(),
            sessions,
        )

    except ValueError:
        record_audit(
            request,
            "auth.password.reset",
            "failure",
        )

        raise HTTPException(
            400, "Invalid reset token or password"
        ) from None

    record_audit(
        request,
        "auth.password.reset",
        "success",
        actor,
    )

    return {
        "success": True,
        "message": "Password reset successfully",
    }


@router.post("/password/change")
@coordinate_auth
def change_password(
    body: ChangePasswordRequest,
    request: Request,
    user: User = Depends(get_current_user),
    service: PasswordService = Depends(get_password_service),
    sessions: SessionRepository = Depends(
        get_session_repository
    ),
    settings: Settings = Depends(get_settings),
):
    enforce_password_limit(request, "change", (user.tenant_id, user.id), settings.PASSWORD_CHANGE_USER_LIMIT, settings)
    try:
        service.change_password(
            user,
            body.current_password.get_secret_value(),
            body.new_password.get_secret_value(),
            sessions,
        )

    except ValueError:
        record_audit(
            request,
            "auth.password.change",
            "failure",
            user,
        )

        raise HTTPException(
            400, "Password change failed"
        ) from None

    record_audit(
        request,
        "auth.password.change",
        "success",
        user,
    )

    return {
        "success": True,
        "message": "Password changed. Please log in again.",
    }
