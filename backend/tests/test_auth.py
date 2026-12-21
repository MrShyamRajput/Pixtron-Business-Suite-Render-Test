from uuid import uuid4, UUID
import pytest

from app.modules.auth.models import User
from app.modules.auth.enums import UserRole, UserStatus


def test_super_admin_without_tenant():
    user = User(
        name="Platform Admin",
        email="admin@example.com",
        role=UserRole.SUPER_ADMIN,
    )

    assert user.tenant_id is None


def test_company_admin_with_tenant():
    tenant_id = uuid4()

    user = User(
        name="Company Admin",
        email="company@example.com",
        role=UserRole.COMPANY_ADMIN,
        tenant_id=tenant_id,
    )

    assert user.tenant_id == tenant_id


def test_company_admin_without_tenant():
    with pytest.raises(ValueError):
        User(
            name="Company Admin",
            email="company@example.com",
            role=UserRole.COMPANY_ADMIN,
        )


def test_super_admin_with_tenant():
    with pytest.raises(ValueError):
        User(
            name="Platform Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            tenant_id=uuid4(),
        )


def test_email_normalization():
    user = User(
        name="Platform Admin",
        email=" ADMIN@EXAMPLE.COM ",
        role=UserRole.SUPER_ADMIN,
    )

    assert user.email == "admin@example.com"

from app.modules.auth.repositories import (
    InMemoryUserRepository,
    DuplicateEmailError,
)


def test_repository_create_user():
    repo = InMemoryUserRepository()

    user = User(
        name="Platform Admin",
        email="admin@example.com",
        role=UserRole.SUPER_ADMIN,
    )

    created = repo.create(user)

    assert created.id == user.id
    assert repo.get_by_email(user.email) == created


def test_repository_email_lookup():
    repo = InMemoryUserRepository()

    user = User(
        name="Admin",
        email="admin@example.com",
        role=UserRole.SUPER_ADMIN,
    )

    repo.create(user)

    result = repo.get_by_email(" ADMIN@EXAMPLE.COM ")

    assert result.id == user.id


def test_repository_duplicate_email():
    repo = InMemoryUserRepository()

    repo.create(
        User(
            name="Admin One",
            email="admin@example.com",
            role=UserRole.COMPANY_ADMIN,
            tenant_id=uuid4(),
        )
    )

    with pytest.raises(DuplicateEmailError):
        repo.create(
            User(
                name="Admin Two",
                email="ADMIN@example.com",
                role=UserRole.COMPANY_ADMIN,
                tenant_id=uuid4(),
            )
        )


def test_repository_tenant_isolation():
    repo = InMemoryUserRepository()

    tenant_a = uuid4()
    tenant_b = uuid4()

    user = repo.create(
        User(
            name="Company Admin",
            email="company@example.com",
            role=UserRole.COMPANY_ADMIN,
            tenant_id=tenant_a,
        )
    )

    assert repo.get_by_id(user.id, tenant_a) is not None
    assert repo.get_by_id(user.id, tenant_b) is None
    assert repo.get_by_id(user.id, None) is None


def test_repository_unknown_email():
    repo = InMemoryUserRepository()

    assert repo.get_by_email("unknown@example.com") is None


def test_repository_prevents_external_mutation():
    repo = InMemoryUserRepository()

    user = repo.create(
        User(
            name="Original Name",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
        )
    )

    user.name = "Modified Name"

    stored = repo.get_by_id(user.id, None)

    assert stored.name == "Original Name"


from app.core.security import (
    hash_password,
    verify_password,
    needs_rehash,
)


def test_password_hashing():
    password = "TestPassword@123"
    hashed = hash_password(password)

    assert hashed != password
    assert hashed.startswith("$argon2id$")


def test_correct_password():
    password = "TestPassword@123"
    hashed = hash_password(password)

    assert verify_password(password, hashed) is True


def test_incorrect_password():
    hashed = hash_password("TestPassword@123")

    assert verify_password("WrongPassword", hashed) is False


def test_unique_password_hashes():
    password = "TestPassword@123"

    assert hash_password(password) != hash_password(password)


def test_invalid_password_hash():
    assert verify_password("TestPassword", "invalid") is False


def test_password_rehash():
    hashed = hash_password("TestPassword@123")

    assert needs_rehash(hashed) is False

from app.core.config import Settings
from app.modules.auth.services import AuthService


def bootstrap_settings():
    return Settings(
        _env_file=None,
        SUPER_ADMIN_NAME="Test Super Admin",
        SUPER_ADMIN_EMAIL="bootstrap@example.com",
        SUPER_ADMIN_PASSWORD="TestPassword@123",
        JWT_SECRET_KEY="test-only-signing-key-" * 4,
    )


def test_bootstrap_super_admin():
    repo = InMemoryUserRepository()
    service = AuthService(repo)

    user = service.bootstrap_super_admin(
        bootstrap_settings()
    )

    assert user.role == UserRole.SUPER_ADMIN
    assert user.tenant_id is None
    assert user.mfa_enabled is False
    assert user.password_hash.startswith("$argon2id$")

    assert verify_password(
        "TestPassword@123",
        user.password_hash,
    )


def test_bootstrap_prevents_duplicate_admin():
    repo = InMemoryUserRepository()
    service = AuthService(repo)

    first = service.bootstrap_super_admin(
        bootstrap_settings()
    )

    second = service.bootstrap_super_admin(
        bootstrap_settings()
    )

    assert first.id == second.id


def test_bootstrap_missing_credentials():
    repo = InMemoryUserRepository()
    service = AuthService(repo)

    settings = Settings(
        _env_file=None,
        SUPER_ADMIN_EMAIL=None,
        SUPER_ADMIN_PASSWORD=None,
        JWT_SECRET_KEY="test-only-signing-key-" * 4,
    )

    with pytest.raises(RuntimeError):
        service.bootstrap_super_admin(settings)


def test_bootstrap_identity_conflict():
    repo = InMemoryUserRepository()
    service = AuthService(repo)

    repo.create(
        User(
            name="Company Admin",
            email="bootstrap@example.com",
            role=UserRole.COMPANY_ADMIN,
            tenant_id=uuid4(),
        )
    )

    with pytest.raises(RuntimeError):
        service.bootstrap_super_admin(
            bootstrap_settings()
        )

def test_repository_update_user():
    repo = InMemoryUserRepository()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
        )
    )

    user.name = "Updated Admin"
    repo.update(user, None)
    stored = repo.get_by_id(user.id, None)
    assert stored.name == "Updated Admin"


def test_repository_rejects_cross_tenant_update():
    repo = InMemoryUserRepository()
    tenant_id = uuid4()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.COMPANY_ADMIN,
            tenant_id=tenant_id,
        )
    )

    with pytest.raises(ValueError):
        repo.update(user, uuid4())


def test_repository_rejects_role_change():
    repo = InMemoryUserRepository()
    tenant_id = uuid4()

    user = repo.create(
        User(
            name="Employee",
            email="employee@example.com",
            role=UserRole.EMPLOYEE,
            tenant_id=tenant_id,
        )
    )

    user.role = UserRole.COMPANY_ADMIN

    with pytest.raises(ValueError):
        repo.update(user, tenant_id)

def test_valid_login_credentials():
    repo = InMemoryUserRepository()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
            password_hash=hash_password("TestPassword123!"),
        )
    )

    service = AuthService(repo)

    result = service.validate_credentials(
        "admin@example.com",
        "TestPassword123!",
    )

    assert result.id == user.id


def test_invalid_login_password():
    repo = InMemoryUserRepository()

    repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
            password_hash=hash_password("TestPassword123!"),
        )
    )

    service = AuthService(repo)

    with pytest.raises(ValueError):
        service.validate_credentials(
            "admin@example.com",
            "wrong-password",
        )


def test_unknown_login_email():
    service = AuthService(InMemoryUserRepository())

    with pytest.raises(ValueError):
        service.validate_credentials(
            "unknown@example.com",
            "TestPassword123!",
        )

from app.modules.auth.login_attempts import (
    InMemoryLoginAttemptRepository,
)


def test_account_lockout():
    repo = InMemoryLoginAttemptRepository()
    email = "admin@example.com"

    for _ in range(4):
        repo.record_failure(email, 5, 15)

    assert repo.is_locked(email) is False

    repo.record_failure(email, 5, 15)

    assert repo.is_locked(email) is True


def test_login_attempt_reset():
    repo = InMemoryLoginAttemptRepository()
    email = "admin@example.com"

    for _ in range(4):
        repo.record_failure(email, 5, 15)

    repo.reset(email)
    repo.record_failure(email, 5, 15)

    assert repo.is_locked(email) is False


def test_lockout_expiration():
    repo = InMemoryLoginAttemptRepository()
    email = "admin@example.com"

    for _ in range(5):
        repo.record_failure(email, 5, 0)

    assert repo.is_locked(email) is False


def test_login_attempt_isolation():
    repo = InMemoryLoginAttemptRepository()

    for _ in range(5):
        repo.record_failure("admin@example.com", 5, 15)

    assert repo.is_locked("admin@example.com") is True
    assert repo.is_locked("other@example.com") is False

from app.core.config import get_settings


def test_authentication_enforces_lockout():
    repo = InMemoryUserRepository()
    attempts = InMemoryLoginAttemptRepository()
    settings = get_settings()

    repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
            password_hash=hash_password("TestPassword123!"),
        )
    )

    service = AuthService(repo)

    for _ in range(settings.MAX_LOGIN_ATTEMPTS):
        with pytest.raises(ValueError):
            service.authenticate(
                "admin@example.com",
                "wrong-password",
                attempts,
                settings,
            )

    assert attempts.is_locked("admin@example.com")

    with pytest.raises(ValueError):
        service.authenticate(
            "admin@example.com",
            "TestPassword123!",
            attempts,
            settings,
        )


def test_successful_authentication_resets_attempts():
    repo = InMemoryUserRepository()
    attempts = InMemoryLoginAttemptRepository()
    settings = get_settings()

    repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
            password_hash=hash_password("TestPassword123!"),
        )
    )

    service = AuthService(repo)

    for _ in range(settings.MAX_LOGIN_ATTEMPTS - 1):
        with pytest.raises(ValueError):
            service.authenticate(
                "admin@example.com",
                "wrong-password",
                attempts,
                settings,
            )

    user = service.authenticate(
        "admin@example.com",
        "TestPassword123!",
        attempts,
        settings,
    )

    assert user.email == "admin@example.com"

    attempts.record_failure(
        user.email,
        settings.MAX_LOGIN_ATTEMPTS,
        settings.ACCOUNT_LOCKOUT_MINUTES,
    )

    assert not attempts.is_locked(user.email)

import pyotp

from app.modules.auth.mfa import (
    generate_mfa_secret,
    generate_provisioning_uri,
    verify_totp,
)


def test_generate_mfa_secret():
    secret = generate_mfa_secret()

    assert len(secret) >= 32
    assert secret != generate_mfa_secret()


def test_generate_provisioning_uri():
    secret = generate_mfa_secret()

    uri = generate_provisioning_uri(
        secret,
        "admin@example.com",
    )

    assert uri.startswith("otpauth://totp/")
    assert secret in uri


def test_valid_totp():
    secret = generate_mfa_secret()
    code = pyotp.TOTP(secret).now()

    assert verify_totp(secret, code) is True


def test_invalid_totp():
    secret = generate_mfa_secret()
    current_code = pyotp.TOTP(secret).now()

    wrong_code = (
        "000000"
        if current_code != "000000"
        else "111111"
    )

    assert verify_totp(secret, wrong_code) is False


def test_invalid_totp_format():
    secret = generate_mfa_secret()

    assert verify_totp(secret, "abc123") is False
    assert verify_totp(secret, "123") is False
    assert verify_totp(secret, "1234567") is False

from app.modules.auth.mfa_challenges import (
    InMemoryMFAChallengeRepository,
)


def test_create_mfa_challenge():
    repo = InMemoryMFAChallengeRepository()
    user_id = uuid4()

    challenge = repo.create(
        user_id, None, "enrollment", 5
    )

    assert challenge.user_id == user_id
    assert repo.get_active(challenge.id) is not None


def test_mfa_challenge_expiration():
    repo = InMemoryMFAChallengeRepository()

    challenge = repo.create(
        uuid4(), None, "verification", 0
    )

    assert repo.get_active(challenge.id) is None


def test_mfa_challenge_reuse():
    repo = InMemoryMFAChallengeRepository()

    challenge = repo.create(
        uuid4(), None, "verification", 5
    )

    assert repo.consume(challenge.id) is True
    assert repo.consume(challenge.id) is False
    assert repo.get_active(challenge.id) is None


def test_mfa_challenge_attempt_limit():
    repo = InMemoryMFAChallengeRepository()

    challenge = repo.create(
        uuid4(), None, "verification", 5
    )

    for _ in range(4):
        repo.record_failure(challenge.id, 5)

    assert repo.get_active(challenge.id) is not None

    repo.record_failure(challenge.id, 5)

    assert repo.get_active(challenge.id) is None

@pytest.mark.parametrize(
    "mfa_enabled, expected_step, expected_purpose",
    [
        (False, "mfa_enrollment", "enrollment"),
        (True, "mfa_verification", "verification"),
    ],
)
def test_login_mfa_challenge(
    mfa_enabled,
    expected_step,
    expected_purpose,
):
    repo = InMemoryUserRepository()
    attempts = InMemoryLoginAttemptRepository()
    challenges = InMemoryMFAChallengeRepository()
    settings = get_settings()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
            password_hash=hash_password(
                "TestPassword123!"
            ),
            mfa_enabled=mfa_enabled,
            mfa_secret=(
                generate_mfa_secret()
                if mfa_enabled else None
            ),
        )
    )

    service = AuthService(repo)

    result = service.login(
        user.email,
        "TestPassword123!",
        attempts,
        challenges,
        settings,
    )

    assert result.next_step == expected_step
    assert result.challenge_id is not None
    assert result.access_token is None
    assert result.refresh_token is None

    challenge = challenges.get_active(
        result.challenge_id
    )

    assert challenge.user_id == user.id
    assert challenge.purpose == expected_purpose

def test_mfa_enrollment():
    repo = InMemoryUserRepository()
    challenges = InMemoryMFAChallengeRepository()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
        )
    )

    challenge = challenges.create(
        user.id, None, "enrollment", 5
    )

    service = AuthService(repo)

    result = service.enroll_mfa(
        challenge.id, challenges
    )

    assert result.provisioning_uri.startswith(
        "otpauth://totp/"
    )

    repeated = service.enroll_mfa(
        challenge.id, challenges
    )

    assert (
        result.provisioning_uri
        == repeated.provisioning_uri
    )

    stored = repo.get_by_id(user.id, None)

    assert stored.mfa_enabled is False
    assert stored.mfa_secret is None


def test_expired_mfa_enrollment():
    repo = InMemoryUserRepository()
    challenges = InMemoryMFAChallengeRepository()

    challenge = challenges.create(
        uuid4(), None, "enrollment", 0
    )

    service = AuthService(repo)

    with pytest.raises(ValueError):
        service.enroll_mfa(
            challenge.id, challenges
        )


def test_wrong_mfa_challenge_purpose():
    repo = InMemoryUserRepository()
    challenges = InMemoryMFAChallengeRepository()

    challenge = challenges.create(
        uuid4(), None, "verification", 5
    )

    service = AuthService(repo)

    with pytest.raises(ValueError):
        service.enroll_mfa(
            challenge.id, challenges
        )

from app.modules.auth.mfa import (
    get_verified_totp_step,
)


def test_verified_totp_step():
    secret = generate_mfa_secret()
    code = pyotp.TOTP(secret).now()

    step = get_verified_totp_step(secret, code)

    assert isinstance(step, int)


def test_mfa_replay_protection():
    repo = InMemoryUserRepository()
    secret = generate_mfa_secret()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
            mfa_enabled=True,
            mfa_secret=secret,
        )
    )

    assert repo.accept_mfa_step(
        user.id, None, 100, secret
    ) is True

    assert repo.accept_mfa_step(
        user.id, None, 100, secret
    ) is False

    assert repo.accept_mfa_step(
        user.id, None, 99, secret
    ) is False

    assert repo.accept_mfa_step(
        user.id, None, 101, secret
    ) is True


def test_enable_mfa():
    repo = InMemoryUserRepository()
    secret = generate_mfa_secret()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
        )
    )

    assert repo.enable_mfa(
        user.id, None, secret, 100
    ) is True

    stored = repo.get_by_id(user.id, None)

    assert stored.mfa_enabled is True
    assert stored.mfa_secret == secret
    assert stored.mfa_last_used_step == 100

    assert repo.enable_mfa(
        user.id, None, generate_mfa_secret(), 101
    ) is False


def test_enable_mfa_rejects_cross_tenant():
    repo = InMemoryUserRepository()
    tenant_id = uuid4()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.COMPANY_ADMIN,
            tenant_id=tenant_id,
            status=UserStatus.ACTIVE,
        )
    )

    assert repo.enable_mfa(
        user.id, uuid4(), generate_mfa_secret(), 100
    ) is False


def test_generic_update_preserves_mfa():
    repo = InMemoryUserRepository()
    secret = generate_mfa_secret()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
        )
    )

    assert repo.enable_mfa(
        user.id, None, secret, 100
    ) is True

    user.name = "Updated Admin"
    repo.update(user, None)

    stored = repo.get_by_id(user.id, None)

    assert stored.name == "Updated Admin"
    assert stored.mfa_enabled is True
    assert stored.mfa_secret == secret
    assert stored.mfa_last_used_step == 100


def test_mfa_enrollment_confirmation():
    repo = InMemoryUserRepository()
    challenges = InMemoryMFAChallengeRepository()
    settings = get_settings()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
        )
    )

    challenge = challenges.create(
        user.id, None, "enrollment", 5
    )

    secret = challenges.get_or_set_enrollment_secret(
        challenge.id,
        generate_mfa_secret(),
    )

    service = AuthService(repo)
    code = pyotp.TOTP(secret).now()

    result = service.verify_mfa(
        challenge.id, code, challenges, settings
    )

    assert result.mfa_enabled is True
    assert result.mfa_secret == secret
    assert result.mfa_last_used_step is not None
    assert challenges.get_active(challenge.id) is None


def test_mfa_verification_and_replay():
    repo = InMemoryUserRepository()
    challenges = InMemoryMFAChallengeRepository()
    settings = get_settings()
    secret = generate_mfa_secret()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
            mfa_enabled=True,
            mfa_secret=secret,
        )
    )

    first = challenges.create(
        user.id, None, "verification", 5
    )

    second = challenges.create(
        user.id, None, "verification", 5
    )

    service = AuthService(repo)
    code = pyotp.TOTP(secret).now()

    result = service.verify_mfa(
        first.id, code, challenges, settings
    )

    assert result.id == user.id

    with pytest.raises(ValueError):
        service.verify_mfa(
            second.id, code, challenges, settings
        )


def test_mfa_invalid_code():
    repo = InMemoryUserRepository()
    challenges = InMemoryMFAChallengeRepository()
    settings = get_settings()
    secret = generate_mfa_secret()

    user = repo.create(
        User(
            name="Admin",
            email="admin@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
            mfa_enabled=True,
            mfa_secret=secret,
        )
    )

    challenge = challenges.create(
        user.id, None, "verification", 5
    )

    service = AuthService(repo)

    with pytest.raises(ValueError):
        service.verify_mfa(
            challenge.id,
            "invalid",
            challenges,
            settings,
        )

    stored = challenges.get_active(challenge.id)

    assert stored.failed_attempts == 1


from app.core.tokens import (
    create_access_token,
    decode_access_token,
)


def test_create_and_decode_access_token():
    settings = get_settings()

    user_id = uuid4()
    tenant_id = uuid4()
    session_id = uuid4()

    token = create_access_token(
        user_id,
        tenant_id,
        session_id,
        settings,
    )

    payload = decode_access_token(token, settings)

    assert payload["sub"] == str(user_id)
    assert payload["tenant_id"] == str(tenant_id)
    assert payload["sid"] == str(session_id)
    assert payload["type"] == "access"


def test_super_admin_access_token():
    settings = get_settings()

    token = create_access_token(
        uuid4(), None, uuid4(), settings
    )

    payload = decode_access_token(token, settings)

    assert payload["tenant_id"] is None


def test_expired_access_token():
    settings = get_settings().model_copy(
        update={"ACCESS_TOKEN_EXPIRE_MINUTES": -1}
    )

    token = create_access_token(
        uuid4(), None, uuid4(), settings
    )

    with pytest.raises(ValueError):
        decode_access_token(token, settings)


def test_invalid_access_token():
    settings = get_settings()

    with pytest.raises(ValueError):
        decode_access_token(
            "invalid.jwt.token",
            settings,
        )

from datetime import datetime, timedelta, UTC

from app.modules.auth.sessions import AuthSession


def create_test_session():
    return AuthSession(
        user_id=uuid4(),
        tenant_id=None,
        refresh_token_hash="test-hash",
        expires_at=datetime.now(UTC)
        + timedelta(days=7),
    )


def test_active_session():
    session = create_test_session()

    assert session.is_active(15) is True


def test_expired_session():
    session = create_test_session()

    session.expires_at = (
        datetime.now(UTC) - timedelta(seconds=1)
    )

    assert session.is_active(15) is False


def test_idle_session():
    session = create_test_session()

    session.last_activity_at = (
        datetime.now(UTC) - timedelta(minutes=16)
    )

    assert session.is_active(15) is False


def test_revoked_session():
    session = create_test_session()

    session.revoked_at = datetime.now(UTC)
    session.revocation_reason = "logout"

    assert session.is_active(15) is False


from app.modules.auth.session_repository import (
    InMemorySessionRepository,
)


def test_create_and_get_session():
    repo = InMemorySessionRepository()
    session = create_test_session()

    repo.create(session)

    stored = repo.get_by_id(
        session.id,
        session.user_id,
        session.tenant_id,
    )

    assert stored.id == session.id
    assert stored.is_active(15)


def test_revoke_session():
    repo = InMemorySessionRepository()
    session = repo.create(create_test_session())

    assert repo.revoke(
        session.id,
        session.user_id,
        session.tenant_id,
        "logout",
    ) is True

    stored = repo.get_by_id(
        session.id,
        session.user_id,
        session.tenant_id,
    )

    assert stored.is_active(15) is False


def test_revoke_all_sessions():
    repo = InMemorySessionRepository()
    user_id = uuid4()

    for _ in range(3):
        session = create_test_session()
        session.user_id = user_id
        repo.create(session)

    other = repo.create(create_test_session())

    assert repo.revoke_all(
        user_id, None, "logout_all"
    ) == 3

    stored = repo.get_by_id(
        other.id, other.user_id, None
    )

    assert stored.is_active(15)


def test_session_isolation():
    repo = InMemorySessionRepository()
    session = repo.create(create_test_session())

    assert repo.get_by_id(
        session.id, uuid4(), None
    ) is None

    assert repo.get_by_id(
        session.id, session.user_id, uuid4()
    ) is None

    assert repo.revoke(
        session.id, uuid4(), None, "logout"
    ) is False


from app.core.tokens import (
    generate_refresh_token,
    hash_refresh_token,
    verify_refresh_token,
)


def test_generate_refresh_token():
    token = generate_refresh_token()

    assert len(token) >= 64
    assert token != generate_refresh_token()


def test_hash_refresh_token():
    token = generate_refresh_token()
    hashed = hash_refresh_token(token)

    assert len(hashed) == 64
    assert hashed != token
    assert hashed == hash_refresh_token(token)


def test_verify_refresh_token():
    token = generate_refresh_token()
    hashed = hash_refresh_token(token)

    assert verify_refresh_token(
        token, hashed
    ) is True


def test_reject_invalid_refresh_token():
    token = generate_refresh_token()
    hashed = hash_refresh_token(token)

    assert verify_refresh_token(
        generate_refresh_token(), hashed
    ) is False


def test_refresh_token_rotation():
    repo = InMemorySessionRepository()
    session = repo.create(create_test_session())

    assert repo.rotate_refresh_token(
        session.id,
        session.user_id,
        session.tenant_id,
        "test-hash",
        "new-hash",
        15,
    ) is True

    stored = repo.get_by_id(
        session.id, session.user_id, None
    )

    assert stored.refresh_token_hash == "new-hash"
    assert "test-hash" in stored.used_refresh_token_hashes


def test_refresh_token_reuse_revokes_session():
    repo = InMemorySessionRepository()
    session = repo.create(create_test_session())

    assert repo.rotate_refresh_token(
        session.id, session.user_id, None,
        "test-hash", "new-hash", 15,
    )

    assert not repo.rotate_refresh_token(
        session.id, session.user_id, None,
        "test-hash", "another-hash", 15,
    )

    stored = repo.get_by_id(
        session.id, session.user_id, None
    )

    assert stored.revoked_at is not None
    assert stored.revocation_reason == "refresh_token_reuse"


def test_invalid_refresh_token_rotation():
    repo = InMemorySessionRepository()
    session = repo.create(create_test_session())

    assert not repo.rotate_refresh_token(
        session.id, session.user_id, None,
        "wrong-hash", "new-hash", 15,
    )

    stored = repo.get_by_id(
        session.id, session.user_id, None
    )

    assert stored.refresh_token_hash == "test-hash"
    assert stored.revoked_at is None


def test_expired_session_rejects_rotation():
    repo = InMemorySessionRepository()
    session = create_test_session()

    session.expires_at = (
        datetime.now(UTC) - timedelta(seconds=1)
    )

    repo.create(session)

    assert not repo.rotate_refresh_token(
        session.id, session.user_id, None,
        "test-hash", "new-hash", 15,
    )


from app.modules.auth.session_service import (
    SessionService,
)


def test_session_token_issuance():
    repo = InMemorySessionRepository()
    settings = get_settings()
    service = SessionService(repo, settings)

    user = User(
        name="Admin",
        email="admin@example.com",
        role=UserRole.SUPER_ADMIN,
        status=UserStatus.ACTIVE,
        mfa_enabled=True,
        mfa_secret=generate_mfa_secret(),
    )

    result = service.create_session(user)

    assert result.next_step == "authenticated"
    assert result.access_token is not None
    assert result.refresh_token is not None
    assert result.expires_in == 900


def test_session_stores_refresh_hash():
    repo = InMemorySessionRepository()
    settings = get_settings()
    service = SessionService(repo, settings)

    user = User(
        name="Admin",
        email="admin@example.com",
        role=UserRole.SUPER_ADMIN,
        status=UserStatus.ACTIVE,
        mfa_enabled=True,
        mfa_secret=generate_mfa_secret(),
    )

    result = service.create_session(user)

    payload = decode_access_token(
        result.access_token, settings
    )

    session = repo.get_by_id(
        UUID(payload["sid"]),
        user.id,
        None,
    )

    assert session is not None

    assert session.refresh_token_hash == (
        hash_refresh_token(result.refresh_token)
    )


def test_session_requires_admin_mfa():
    service = SessionService(
        InMemorySessionRepository(),
        get_settings(),
    )

    user = User(
        name="Admin",
        email="admin@example.com",
        role=UserRole.SUPER_ADMIN,
        status=UserStatus.ACTIVE,
        mfa_enabled=False,
    )

    with pytest.raises(ValueError):
        service.create_session(user)


def test_complete_login_after_mfa():
    users = InMemoryUserRepository()
    auth = AuthService(users)
    settings = bootstrap_settings()

    user = auth.bootstrap_super_admin(settings)

    challenges = InMemoryMFAChallengeRepository()
    sessions = InMemorySessionRepository()

    session_service = SessionService(
        sessions, settings
    )

    challenge = challenges.create(
        user.id,
        user.tenant_id,
        "enrollment",
        5,
    )

    auth.enroll_mfa(challenge.id, challenges)

    stored = challenges.get_active(challenge.id)

    code = pyotp.TOTP(
        stored.enrollment_secret
    ).now()

    result = auth.complete_login(
        challenge.id,
        code,
        challenges,
        session_service,
        settings,
    )

    assert result.next_step == "authenticated"
    assert result.access_token
    assert result.refresh_token

    assert challenges.get_active(
        challenge.id
    ) is None


def test_complete_login_rejects_invalid_challenge():
    auth = AuthService(InMemoryUserRepository())
    settings = bootstrap_settings()

    session_service = SessionService(
        InMemorySessionRepository(),
        settings,
    )

    with pytest.raises(ValueError):
        auth.complete_login(
            uuid4(),
            "123456",
            InMemoryMFAChallengeRepository(),
            session_service,
            settings,
        )

def test_session_activity_update():
    repo = InMemorySessionRepository()
    session = create_test_session()

    session.last_activity_at = (
        datetime.now(UTC) - timedelta(minutes=5)
    )

    repo.create(session)

    assert repo.validate_and_touch(
        session.id, session.user_id, None, 15
    )

    stored = repo.get_by_id(
        session.id, session.user_id, None
    )

    assert stored.last_activity_at > session.last_activity_at


def test_idle_session_cannot_reactivate():
    repo = InMemorySessionRepository()
    session = create_test_session()

    session.last_activity_at = (
        datetime.now(UTC) - timedelta(minutes=16)
    )

    repo.create(session)

    assert not repo.validate_and_touch(
        session.id, session.user_id, None, 15
    )


def test_activity_rejects_wrong_tenant():
    repo = InMemorySessionRepository()
    session = repo.create(create_test_session())

    assert not repo.validate_and_touch(
        session.id, session.user_id, uuid4(), 15
    )


from app.modules.auth.action_tokens import (
    InMemoryActionTokenRepository,
)


def test_invitation_token():
    repo = InMemoryActionTokenRepository()
    user_id = uuid4()
    tenant_id = uuid4()

    token = repo.issue(
        user_id, tenant_id, "invitation", 1440
    )

    result = repo.consume(token, "invitation")

    assert result is not None
    assert result.user_id == user_id
    assert result.tenant_id == tenant_id
    assert result.token_hash != token


def test_action_token_single_use():
    repo = InMemoryActionTokenRepository()

    token = repo.issue(
        uuid4(), None, "password_reset", 15
    )

    assert repo.consume(token, "password_reset")
    assert repo.consume(token, "password_reset") is None


def test_action_token_wrong_purpose():
    repo = InMemoryActionTokenRepository()

    token = repo.issue(
        uuid4(), uuid4(), "invitation", 1440
    )

    assert repo.consume(token, "password_reset") is None
    assert repo.consume(token, "invitation") is not None


def test_new_token_revokes_previous_token():
    repo = InMemoryActionTokenRepository()
    user_id = uuid4()

    old_token = repo.issue(
        user_id, None, "password_reset", 15
    )

    new_token = repo.issue(
        user_id, None, "password_reset", 15
    )

    assert repo.consume(old_token, "password_reset") is None
    assert repo.consume(new_token, "password_reset")


def test_revoke_all_action_tokens():
    repo = InMemoryActionTokenRepository()
    user_id = uuid4()
    tenant_id = uuid4()

    token = repo.issue(
        user_id, tenant_id, "invitation", 1440
    )

    assert repo.revoke_all(user_id, tenant_id) == 1
    assert repo.consume(token, "invitation") is None


from app.shared.email_service import (
    MockEmailService,
)


def test_mock_email_delivery():
    service = MockEmailService()

    service.send(
        "admin@example.com",
        "Company Invitation",
        "Set your password",
    )

    messages = service.get_messages(
        "admin@example.com"
    )

    assert len(messages) == 1
    assert messages[0].subject == "Company Invitation"


def test_mock_email_recipient_filter():
    service = MockEmailService()

    service.send(
        "admin@example.com",
        "Invitation",
        "Test message",
    )

    assert service.get_messages(
        "other@example.com"
    ) == []


def test_mock_email_clear():
    service = MockEmailService()

    service.send(
        "admin@example.com",
        "Password Reset",
        "Test message",
    )

    service.clear()

    assert service.get_messages(
        "admin@example.com"
    ) == []


from app.modules.auth.password_service import PasswordService


def test_first_time_password_setup():
    users = InMemoryUserRepository()
    tokens = InMemoryActionTokenRepository()

    service = PasswordService(
        users, tokens, get_settings()
    )

    user = users.create(
        User(
            name="Company Admin",
            email="company@example.com",
            role=UserRole.COMPANY_ADMIN,
            tenant_id=uuid4(),
            status=UserStatus.INVITED,
        )
    )

    token = tokens.issue(
        user.id,
        user.tenant_id,
        "invitation",
        1440,
    )

    service.setup_password(
        token, "SecurePassword@123"
    )

    stored = users.get_by_id(
        user.id, user.tenant_id
    )

    assert stored.status == UserStatus.ACTIVE

    assert verify_password(
        "SecurePassword@123",
        stored.password_hash,
    )


def test_setup_rejects_invalid_token():
    service = PasswordService(
        InMemoryUserRepository(),
        InMemoryActionTokenRepository(),
        get_settings(),
    )

    with pytest.raises(ValueError):
        service.setup_password(
            "invalid-token",
            "SecurePassword@123",
        )


def test_setup_rejects_short_password():
    service = PasswordService(
        InMemoryUserRepository(),
        InMemoryActionTokenRepository(),
        get_settings(),
    )

    with pytest.raises(ValueError):
        service.setup_password(
            "test-token", "123"
        )


def test_forgot_and_reset_password():
    users = InMemoryUserRepository()
    tokens = InMemoryActionTokenRepository()
    sessions = InMemorySessionRepository()
    emails = MockEmailService()

    service = PasswordService(
        users, tokens, get_settings()
    )

    user = users.create(
        User(
            name="Admin",
            email="reset@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
            password_hash=hash_password(
                "OldPassword@123"
            ),
        )
    )

    session = create_test_session()
    session.user_id = user.id
    sessions.create(session)

    service.forgot_password(user.email, emails)

    messages = emails.get_messages(user.email)

    assert len(messages) == 1

    token = messages[0].body.split(": ", 1)[1]

    service.reset_password(
        token, "NewPassword@123", sessions
    )

    stored = users.get_by_id(user.id, None)

    assert verify_password(
        "NewPassword@123",
        stored.password_hash,
    )

    assert not verify_password(
        "OldPassword@123",
        stored.password_hash,
    )

    assert not sessions.get_by_id(
        session.id, user.id, None
    ).is_active(15)

    with pytest.raises(ValueError):
        service.reset_password(
            token, "AnotherPassword@123", sessions
        )


def test_forgot_password_unknown_email():
    emails = MockEmailService()

    service = PasswordService(
        InMemoryUserRepository(),
        InMemoryActionTokenRepository(),
        get_settings(),
    )

    service.forgot_password(
        "unknown@example.com", emails
    )

    assert emails.get_messages(
        "unknown@example.com"
    ) == []


def test_reset_password_invalid_token():
    service = PasswordService(
        InMemoryUserRepository(),
        InMemoryActionTokenRepository(),
        get_settings(),
    )

    with pytest.raises(ValueError):
        service.reset_password(
            "invalid-token",
            "NewPassword@123",
            InMemorySessionRepository(),
        )

def test_change_password():
    users = InMemoryUserRepository()
    tokens = InMemoryActionTokenRepository()
    sessions = InMemorySessionRepository()

    service = PasswordService(
        users, tokens, get_settings()
    )

    user = users.create(
        User(
            name="Admin",
            email="change@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
            password_hash=hash_password(
                "OldPassword@123"
            ),
        )
    )

    session = create_test_session()
    session.user_id = user.id
    sessions.create(session)

    service.change_password(
        user,
        "OldPassword@123",
        "NewPassword@123",
        sessions,
    )

    stored = users.get_by_id(user.id, None)

    assert verify_password(
        "NewPassword@123",
        stored.password_hash,
    )

    assert not sessions.get_by_id(
        session.id, user.id, None
    ).is_active(15)


def test_change_password_invalid_current():
    users = InMemoryUserRepository()

    service = PasswordService(
        users,
        InMemoryActionTokenRepository(),
        get_settings(),
    )

    user = users.create(
        User(
            name="Admin",
            email="change@example.com",
            role=UserRole.SUPER_ADMIN,
            status=UserStatus.ACTIVE,
            password_hash=hash_password(
                "OldPassword@123"
            ),
        )
    )

    with pytest.raises(ValueError):
        service.change_password(
            user,
            "WrongPassword@123",
            "NewPassword@123",
            InMemorySessionRepository(),
        )



        