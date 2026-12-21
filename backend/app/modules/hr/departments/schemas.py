from datetime import datetime
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.modules.hr.common import utc_now


class DepartmentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=150)
    code: str | None = Field(default=None, max_length=40)
    description: str | None = Field(default=None, max_length=2000)
    managerId: UUID | None = None

    @field_validator("name")
    @classmethod
    def trim_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Department name cannot be blank")
        return value

class DepartmentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(default=None, min_length=1, max_length=150)
    code: str | None = Field(default=None, max_length=40)
    description: str | None = Field(default=None, max_length=2000)
    managerId: UUID | None = None

    @model_validator(mode="after")
    def validate_required_updates(self):
        for field in {"name"} & self.model_fields_set:
            value = getattr(self, field)
            if value is None or not value.strip():
                raise ValueError("Required organization fields cannot be cleared")
        return self


class DepartmentRecord(DepartmentCreate):
    id: UUID = Field(default_factory=uuid4)
    archived: bool = False
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)

class TeamCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=150)
    departmentId: UUID
    code: str | None = Field(default=None, max_length=40)
    description: str | None = Field(default=None, max_length=2000)
    managerId: UUID | None = None
    status: str = Field(default="Active", pattern="^(Active|Inactive)$")

    @field_validator("name")
    @classmethod
    def trim_team_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Team name cannot be blank")
        return value

class TeamUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(default=None, min_length=1, max_length=150)
    code: str | None = Field(default=None, max_length=40)
    description: str | None = Field(default=None, max_length=2000)
    managerId: UUID | None = None
    status: str | None = Field(default=None, pattern="^(Active|Inactive)$")

    @field_validator("name")
    @classmethod
    def trim_optional_team_name(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Team name cannot be blank")
        return value

    @model_validator(mode="after")
    def validate_required_updates(self):
        for field in {"name", "status"} & self.model_fields_set:
            value = getattr(self, field)
            if value is None or not value.strip():
                raise ValueError("Required organization fields cannot be cleared")
        return self


class TeamRecord(TeamCreate):
    id: UUID = Field(default_factory=uuid4)
    employeeIds: list[UUID] = Field(default_factory=list)
    archived: bool = False
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)

class EmployeeIds(BaseModel):
    model_config = ConfigDict(extra="forbid")
    employeeIds: list[UUID] = Field(min_length=1)


class DepartmentManagerAssignment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    managerId: UUID | None
