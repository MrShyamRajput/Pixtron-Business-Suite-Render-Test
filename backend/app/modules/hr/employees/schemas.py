from datetime import date, datetime
from enum import StrEnum
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.modules.hr.common import utc_now


class EmploymentStatus(StrEnum):
    ACTIVE = "Active"
    ON_LEAVE = "On Leave"
    INACTIVE = "Inactive"
    TERMINATED = "Terminated"

class EmployeeCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    employeeCode: str = Field(min_length=1, max_length=50)
    firstName: str = Field(min_length=1, max_length=100)
    lastName: str = Field(min_length=1, max_length=100)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=40)
    designation: str | None = Field(default=None, max_length=120)
    departmentId: UUID | None = None
    reportingManagerId: UUID | None = None
    employmentStatus: EmploymentStatus = EmploymentStatus.ACTIVE
    employmentType: str | None = Field(default=None, max_length=80)
    joiningDate: date | None = None
    address: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("employeeCode", "firstName", "lastName", "email")
    @classmethod
    def trim_required(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        if "@" not in value or "." not in value.rsplit("@", 1)[-1]:
            raise ValueError("A valid email address is required")
        return value.lower()

class EmployeeUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    employeeCode: str | None = Field(default=None, min_length=1, max_length=50)
    firstName: str | None = Field(default=None, min_length=1, max_length=100)
    lastName: str | None = Field(default=None, min_length=1, max_length=100)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=40)
    designation: str | None = Field(default=None, max_length=120)
    departmentId: UUID | None = None
    reportingManagerId: UUID | None = None
    employmentStatus: EmploymentStatus | None = None
    employmentType: str | None = Field(default=None, max_length=80)
    joiningDate: date | None = None
    address: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=5000)

    @model_validator(mode="after")
    def validate_required_updates(self):
        for field in {"employeeCode", "firstName", "lastName", "email", "employmentStatus"} & self.model_fields_set:
            value = getattr(self, field)
            if value is None or isinstance(value, str) and not value.strip():
                raise ValueError("Required employee fields cannot be cleared")
        return self


class EmployeeRecord(EmployeeCreate):
    id: UUID = Field(default_factory=uuid4)
    archived: bool = False
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)

class StatusChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    employmentStatus: EmploymentStatus
    reason: str | None = Field(default=None, max_length=1000)


class DepartmentAssignment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    departmentId: UUID | None


class ManagerAssignment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reportingManagerId: UUID | None


class DesignationUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    designation: str | None = Field(max_length=120)
