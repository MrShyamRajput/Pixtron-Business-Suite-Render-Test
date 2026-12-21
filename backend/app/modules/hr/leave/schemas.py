from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.modules.hr.common import utc_now


class LeaveStatus(StrEnum):
    PENDING = "Pending"
    APPROVED = "Approved"
    REJECTED = "Rejected"
    CANCELLED = "Cancelled"


class LeaveCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    employeeId: UUID
    leaveType: str = Field(min_length=1, max_length=80)
    startDate: date
    endDate: date
    reason: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def valid_period(self):
        if self.endDate < self.startDate:
            raise ValueError("endDate must be on or after startDate")
        return self


class LeaveRecord(LeaveCreate):
    id: UUID = Field(default_factory=uuid4)
    status: LeaveStatus = LeaveStatus.PENDING
    decisionBy: UUID | None = None
    decisionReason: str | None = None
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)


class LeaveDecision(BaseModel):
    reason: str | None = Field(default=None, max_length=1000)


class LeaveBalance(BaseModel):
    employeeId: UUID
    leaveType: str
    usedDays: Decimal


class HolidayCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=150)
    holidayDate: date
    description: str | None = Field(default=None, max_length=1000)
    departmentId: UUID | None = None


class HolidayRecord(HolidayCreate):
    id: UUID = Field(default_factory=uuid4)
    createdBy: UUID | None = None
    updatedBy: UUID | None = None
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)


class HolidayUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(default=None, min_length=1, max_length=150)
    holidayDate: date | None = None
    description: str | None = Field(default=None, max_length=1000)
    departmentId: UUID | None = None
