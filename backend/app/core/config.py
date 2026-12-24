from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import EmailStr, Field, HttpUrl, PositiveInt, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    APP_NAME: str = "Pixtron Business Management Suite"
    APP_VERSION: str = "1.0.0"
    APP_ENV: Literal[
        "development", "staging", "production"
    ] = "development"

    DEBUG: bool = False
    DEV_TESTING_DASHBOARD: bool = False
    API_V1_PREFIX: str = "/api/v1"

    SUPER_ADMIN_NAME: str = "Pixtron Super Admin"
    SUPER_ADMIN_EMAIL: EmailStr | None = None
    SUPER_ADMIN_PASSWORD: SecretStr | None = None

    MAX_LOGIN_ATTEMPTS: int = 5
    ACCOUNT_LOCKOUT_MINUTES: int = 15

    PASSWORD_MIN_LENGTH: int = 12
    PASSWORD_MAX_LENGTH: int = 128

    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    SESSION_MAX_DAYS: int = 7
    SESSION_IDLE_MINUTES: int = 300

    PASSWORD_RESET_EXPIRE_MINUTES: int = 15
    INVITATION_EXPIRE_HOURS: int = 24

    MFA_CHALLENGE_EXPIRE_MINUTES: int = 5
    MAX_MFA_ATTEMPTS: PositiveInt = 5
    MFA_FAILURE_WINDOW_MINUTES: PositiveInt = 15
    PASSWORD_RATE_WINDOW_MINUTES: PositiveInt = 15
    PASSWORD_FORGOT_EMAIL_LIMIT: PositiveInt = 3
    PASSWORD_FORGOT_IP_LIMIT: PositiveInt = 20
    PASSWORD_SETUP_IP_LIMIT: PositiveInt = 5
    DEV_SKIP_LOOPBACK_PASSWORD_SETUP_THROTTLE: bool = False
    PASSWORD_RESET_IP_LIMIT: PositiveInt = 5
    PASSWORD_CHANGE_USER_LIMIT: PositiveInt = 5

    EMAIL_BACKEND: Literal["mock", "smtp", "brevo"] = "mock"
    BREVO_API_KEY: SecretStr = SecretStr("")
    BREVO_SENDER_EMAIL: str = Field(default="", repr=False)
    BREVO_SENDER_NAME: str = "Pixtron Business Suite"
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = Field(default=587, ge=1, le=65535)
    SMTP_USERNAME: SecretStr = SecretStr("")
    SMTP_PASSWORD: SecretStr = SecretStr("")
    SMTP_FROM_EMAIL: str = Field(default="", repr=False)
    SMTP_FROM_NAME: str = "Pixtron Business Suite"
    EMAIL_LINK_BASE_URL: HttpUrl = HttpUrl("http://127.0.0.1:8000")

    JWT_ALGORITHM: Literal["HS256"] = "HS256"
    JWT_SECRET_KEY: SecretStr
    JWT_ISSUER: str = "pixtron-business-suite"
    JWT_AUDIENCE: str = "pixtron-api"


    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="forbid",
        hide_input_in_errors=True,
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
