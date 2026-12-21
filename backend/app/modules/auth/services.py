from app.core.config import Settings
from app.core.security import hash_password
from app.modules.auth.enums import UserRole, UserStatus
from app.modules.auth.models import User
from app.modules.auth.repositories import UserRepository
from app.core.security import verify_password, hash_password
from app.modules.auth.enums import UserStatus, UserRole
from app.modules.auth.models import User
from app.core.config import Settings
from app.modules.auth.login_attempts import (
    InMemoryLoginAttemptRepository,
)
from app.modules.auth.mfa_challenges import (
    InMemoryMFAChallengeRepository,
)
from collections.abc import Callable
from uuid import UUID
from app.modules.auth.session_service import SessionService

from app.modules.auth.mfa import (
    generate_mfa_secret,
    generate_provisioning_uri,
)

from app.modules.auth.schemas import (
    MFAEnrollmentResponse,
)
from app.modules.auth.mfa import (
    get_verified_totp_step,
)

from app.modules.auth.schemas import LoginResponse


class MFAThrottled(ValueError):
    pass


class AuthService:

    def __init__(self, user_repository: UserRepository, account_eligible: Callable[[User], bool] | None = None):
        self.user_repository = user_repository
        self.account_eligible = account_eligible or (
            lambda user: bool(user.role_codes & {UserRole.SUPER_ADMIN, UserRole.COMPANY_ADMIN})
        )
        self._dummy_password_hash = hash_password(
            "dummy-password-not-for-login"
        )

    def bootstrap_super_admin(self, settings: Settings) -> User:

        if not settings.SUPER_ADMIN_EMAIL:
            raise RuntimeError("Super Admin email is not configured")

        if not settings.SUPER_ADMIN_PASSWORD:
            raise RuntimeError("Super Admin password is not configured")

        password = settings.SUPER_ADMIN_PASSWORD.get_secret_value()

        if not password.strip():
            raise RuntimeError("Super Admin password cannot be empty")

        email = str(settings.SUPER_ADMIN_EMAIL).strip().lower()

        existing_user = self.user_repository.get_by_email(email)

        if existing_user:
            if (
                not existing_user.has_role(UserRole.SUPER_ADMIN)
                or existing_user.tenant_id is not None
            ):
                raise RuntimeError("Super Admin identity conflict")

            return existing_user

        user = User(
            name=settings.SUPER_ADMIN_NAME,
            email=email,
            role=UserRole.SUPER_ADMIN,
            tenant_id=None,
            password_hash=hash_password(password),
            status=UserStatus.ACTIVE,
            mfa_enabled=False,
        )

        return self.user_repository.create(user)

    def validate_credentials(
        self,
        email: str,
        password: str,
    ) -> User:

        user = self.user_repository.get_by_email(
            email.strip().lower()
        )

        password_hash = (
            user.password_hash
            if user and user.password_hash
            else self._dummy_password_hash
        )

        password_valid = verify_password(
            password,
            password_hash,
        )

        if (
            user is None
            or not user.password_hash
            or not password_valid
            or user.status != UserStatus.ACTIVE
        ):
            raise ValueError("Invalid email or password")

        return user

    def authenticate(
        self,
        email: str,
        password: str,
        attempts: InMemoryLoginAttemptRepository,
        settings: Settings,
    ) -> User:

        email = email.strip().lower()

        if attempts.is_locked(email):
            raise ValueError("Invalid email or password")

        try:
            user = self.validate_credentials(
                email, password
            )

        except ValueError:
            attempts.record_failure(
                email,
                settings.MAX_LOGIN_ATTEMPTS,
                settings.ACCOUNT_LOCKOUT_MINUTES,
            )
            raise

        if attempts.is_locked(email):
            raise ValueError("Invalid email or password")

        attempts.reset(email)

        return user

    def login(
        self,
        email: str,
        password: str,
        attempts: InMemoryLoginAttemptRepository,
        challenges: InMemoryMFAChallengeRepository,
        settings: Settings,
        tenant_active: Callable[[UUID | None], bool] | None = None,
        renewal_eligible: Callable[[UUID | None], bool] | None = None,
    ) -> LoginResponse:

        user = self.authenticate(
            email,
            password,
            attempts,
            settings,
        )

        if not self.account_eligible(user):
            raise ValueError("Authentication unavailable")

        if tenant_active is not None and not tenant_active(user.tenant_id):
            raise ValueError("Authentication unavailable")

        purpose = (
            "verification"
            if user.mfa_enabled
            else "enrollment"
        )

        challenge = challenges.create(
            user_id=user.id,
            tenant_id=user.tenant_id,
            purpose=purpose,
            renewal_only=bool(
                renewal_eligible is not None and user.has_role(UserRole.COMPANY_ADMIN)
                and renewal_eligible(user.tenant_id)
            ),
            expire_minutes=(
                settings.MFA_CHALLENGE_EXPIRE_MINUTES
            ),
        )

        return LoginResponse(
            next_step=(
                "mfa_verification"
                if user.mfa_enabled
                else "mfa_enrollment"
            ),
            challenge_id=challenge.id,
        )

    def enroll_mfa(
        self,
        challenge_id: UUID,
        challenges: InMemoryMFAChallengeRepository,
    ) -> MFAEnrollmentResponse:

        challenge = challenges.get_active(challenge_id)

        if (
            challenge is None
            or challenge.purpose != "enrollment"
        ):
            raise ValueError("Invalid MFA challenge")

        user = self.user_repository.get_by_id(
            challenge.user_id,
            challenge.tenant_id,
        )

        if (
            user is None
            or user.status != UserStatus.ACTIVE
            or user.mfa_enabled
            or not self.account_eligible(user)
        ):
            raise ValueError("MFA enrollment unavailable")

        secret = challenges.get_or_set_enrollment_secret(
            challenge_id,
            generate_mfa_secret(),
        )

        return MFAEnrollmentResponse(
            challenge_id=challenge_id,
            provisioning_uri=generate_provisioning_uri(
                secret,
                user.email,
            ),
        )

    def verify_mfa(
        self,
        challenge_id: UUID,
        code: str,
        challenges: InMemoryMFAChallengeRepository,
        settings: Settings,
    ) -> User:

        challenge = challenges.get_active(challenge_id)

        if challenge is None:
            raise ValueError("Invalid MFA challenge")

        user = self.user_repository.get_by_id(
            challenge.user_id,
            challenge.tenant_id,
        )

        if (
            user is None
            or user.status != UserStatus.ACTIVE
            or not self.account_eligible(user)
        ):
            raise ValueError("MFA verification unavailable")

        is_enrollment = (
            challenge.purpose == "enrollment"
        )

        if is_enrollment:
            if user.mfa_enabled:
                raise ValueError("Invalid MFA challenge")

            secret = challenge.enrollment_secret

        else:
            if not user.mfa_enabled:
                raise ValueError("Invalid MFA challenge")

            secret = user.mfa_secret

        if not secret:
            raise ValueError("MFA secret unavailable")

        identity = (user.tenant_id, user.id)
        if challenges.failures.blocked(identity, settings.MAX_MFA_ATTEMPTS):
            raise MFAThrottled("Invalid MFA code")

        step = get_verified_totp_step(secret, code)

        if step is None:
            challenges.failures.take(identity, settings.MAX_MFA_ATTEMPTS, settings.MFA_FAILURE_WINDOW_MINUTES)
            challenges.record_failure(
                challenge_id,
                settings.MAX_MFA_ATTEMPTS,
            )
            raise ValueError("Invalid MFA code")

        if not challenges.consume(challenge_id):
            raise ValueError("Invalid MFA challenge")

        if is_enrollment:
            accepted = self.user_repository.enable_mfa(
                user.id,
                user.tenant_id,
                secret,
                step,
            )

        else:
            accepted = self.user_repository.accept_mfa_step(
                user.id,
                user.tenant_id,
                step,
                secret,
            )

        if not accepted:
            challenges.failures.take(identity, settings.MAX_MFA_ATTEMPTS, settings.MFA_FAILURE_WINDOW_MINUTES)
            raise ValueError("MFA verification rejected")

        verified_user = self.user_repository.get_by_id(
            user.id,
            user.tenant_id,
        )

        if (
            verified_user is None
            or verified_user.status != UserStatus.ACTIVE
        ):
            raise ValueError("MFA verification unavailable")

        challenges.failures.clear(identity)
        return verified_user

    def complete_login(
        self,
        challenge_id,
        code: str,
        challenges,
        session_service: SessionService,
        settings,
    ) -> LoginResponse:

        challenge = challenges.get_active(challenge_id)
        if challenge is None:
            raise ValueError("Invalid MFA challenge")
        user = self.verify_mfa(
            challenge_id,
            code,
            challenges,
            settings,
        )

        return session_service.create_session(user, renewal_only=challenge.renewal_only)