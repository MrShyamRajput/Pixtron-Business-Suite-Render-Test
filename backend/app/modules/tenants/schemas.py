from pydantic import BaseModel, ConfigDict, EmailStr, model_validator

from app.modules.subscriptions.schemas import AssignmentInput, Name


class CompanyProfile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name
    email: EmailStr
    phone: Name
    address: Name
    country: Name
    gst_number: str | None = None


class InitialAdmin(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name
    email: EmailStr
    phone: Name | None = None


class CompanyRegistration(CompanyProfile):
    admin: InitialAdmin
    subscription: AssignmentInput


class CompanyUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name | None = None
    email: EmailStr | None = None
    phone: Name | None = None
    address: Name | None = None
    country: Name | None = None
    gst_number: str | None = None

    @model_validator(mode="after")
    def validate_required_fields(self):
        for name in self.model_fields_set - {"gst_number"}:
            if getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null")
        return self
