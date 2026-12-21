from datetime import datetime, timedelta, UTC
from uuid import UUID, uuid4

import jwt

from app.core.config import Settings
import hashlib
import secrets
import hmac


def create_access_token(
    user_id: UUID,
    tenant_id: UUID | None,
    session_id: UUID,
    settings: Settings,
    *, renewal_only: bool = False,
) -> str:

    now = datetime.now(UTC)

    payload = {
        "sub": str(user_id),
        "tenant_id": (
            str(tenant_id) if tenant_id else None
        ),
        "sid": str(session_id),
        "jti": str(uuid4()),
        "type": "renewal" if renewal_only else "access",
        "iat": now,
        "nbf": now,
        "exp": now + timedelta(
            minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
        ),
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
    }

    return jwt.encode(
        payload,
        settings.JWT_SECRET_KEY.get_secret_value(),
        algorithm=settings.JWT_ALGORITHM,
    )


def decode_access_token(
    token: str,
    settings: Settings,
    *, allow_renewal: bool = False,
) -> dict:

    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY.get_secret_value(),
            algorithms=[settings.JWT_ALGORITHM],
            issuer=settings.JWT_ISSUER,
            audience=settings.JWT_AUDIENCE,
            options={
                "require": [
                "sub", "sid", "jti",
                "type", "iat", "nbf", "exp",
                "iss", "aud",
                ]
            },
        )

        allowed = {"access", "renewal"} if allow_renewal else {"access"}
        if payload["type"] not in allowed:
            raise ValueError("Invalid access token")

        if "tenant_id" not in payload:
            raise ValueError("Invalid access token")

        UUID(payload["sub"])
        UUID(payload["sid"])
        UUID(payload["jti"])

        if payload["tenant_id"] is not None:
            UUID(payload["tenant_id"])

        return payload

    except (jwt.InvalidTokenError, ValueError, TypeError, AttributeError):
        raise ValueError("Invalid access token") from None


def generate_refresh_token() -> str:
    return secrets.token_urlsafe(64)


def hash_refresh_token(token: str) -> str:
    return hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()


def verify_refresh_token(
    token: str,
    stored_hash: str,
) -> bool:

    return hmac.compare_digest(
        hash_refresh_token(token),
        stored_hash,
    )