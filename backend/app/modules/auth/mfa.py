import pyotp
from datetime import datetime, UTC

def generate_mfa_secret() -> str:
    return pyotp.random_base32()


def generate_provisioning_uri(
    secret: str,
    email: str,
    issuer: str = "Pixtron Business Suite",
) -> str:

    return pyotp.TOTP(secret).provisioning_uri(
        name=email,
        issuer_name=issuer,
    )


def get_verified_totp_step(
    secret: str,
    code: str,
) -> int | None:

    if (
        len(code) != 6
        or not code.isascii()
        or not code.isdigit()
    ):
        return None

    totp = pyotp.TOTP(secret)
    now = datetime.now(UTC)

    if not totp.verify(
        code,
        for_time=now,
        valid_window=0,
    ):
        return None

    return totp.timecode(now)


def verify_totp(
    secret: str,
    code: str,
) -> bool:

    return get_verified_totp_step(
        secret, code
    ) is not None