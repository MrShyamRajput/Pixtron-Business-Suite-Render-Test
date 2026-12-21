from typing import Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, SecretStr
from uuid import UUID
from pydantic import BaseModel, SecretStr, Field

class LoginRequest(BaseModel):
    email: EmailStr
    password: SecretStr = Field(
        min_length=1,
        max_length=128,
    )


class LoginResponse(BaseModel):
    next_step: Literal[
        "mfa_enrollment",
        "mfa_verification",
        "authenticated",
        "renewal_authenticated",
    ]

    challenge_id: UUID | None = None
    access_token: str | None = None
    refresh_token: str | None = None
    token_type: str = "bearer"
    expires_in: int | None = None

class MFAEnrollmentResponse(BaseModel):
    challenge_id: UUID
    provisioning_uri: str

class MFAVerificationRequest(BaseModel):
    challenge_id: UUID
    code: str = Field(
        min_length=6,
        max_length=6,
        pattern=r"^[0-9]{6}$",
    )

class RefreshRequest(BaseModel):
    session_id: UUID
    user_id: UUID
    tenant_id: UUID | None = None
    refresh_token: SecretStr = Field(
        min_length=1,
        max_length=256,
    )


class MFAEnrollmentRequest(BaseModel):
    challenge_id: UUID


class PasswordSetupRequest(BaseModel):
    token: SecretStr = Field(min_length=1, max_length=256)
    password: SecretStr = Field(min_length=12, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: SecretStr = Field(min_length=1, max_length=256)
    password: SecretStr = Field(min_length=12, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: SecretStr = Field(
        min_length=1, max_length=128
    )
    new_password: SecretStr = Field(
        min_length=12, max_length=128
    )