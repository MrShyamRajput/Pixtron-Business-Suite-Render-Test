from datetime import UTC, date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from enum import StrEnum
from typing import Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.modules.hr.common import utc_now


def office_timezone(value: str):
    if value == "UTC":
        return UTC
    if len(value) == 9 and value.startswith(("UTC+", "UTC-")) and value[6] == ":":
        hours, minutes = value[4:6], value[7:9]
        if hours.isascii() and hours.isdecimal() and minutes.isascii() and minutes.isdecimal():
            if int(hours) <= 23 and int(minutes) <= 59:
                offset = timedelta(hours=int(hours), minutes=int(minutes))
                return timezone(-offset if value[3] == "-" else offset)
    return ZoneInfo(value)


class AttendanceStatus(StrEnum):
    PENDING = "Pending Approval"
    APPROVED = "Approved"
    REJECTED = "Rejected"


class AttendancePolicy(BaseModel):
    model_config = ConfigDict(extra="forbid")
    timezone: str
    workingDays: set[Literal[1, 2, 3, 4, 5, 6, 7]] = Field(min_length=1)
    officeStart: time
    officeEnd: time
    lateGraceMinutes: int = Field(ge=0, lt=1440)
    fullDayMinutes: int = Field(gt=0, le=1440)
    halfDayMinutes: int = Field(gt=0, le=1440)

    @model_validator(mode="after")
    def validate_schedule(self):
        try:
            office_timezone(self.timezone)
        except (ValueError, ZoneInfoNotFoundError):
            raise ValueError("Use an available IANA timezone or UTC offset such as UTC+05:30") from None
        if (self.officeStart.tzinfo or self.officeEnd.tzinfo
                or self.officeStart >= self.officeEnd):
            raise ValueError("Office hours must be local times in the same day")
        if self.halfDayMinutes > self.fullDayMinutes:
            raise ValueError("Half-day minimum cannot exceed full-day minimum")
        return self


class AttendanceCheckIn(BaseModel):
    employeeId: UUID
    occurredAt: datetime | None = None


class AttendanceBreak(BaseModel):
    startAt: datetime
    endAt: datetime


class AttendanceCheckOut(AttendanceCheckIn):
    unpaidBreaks: list[AttendanceBreak] = Field(default_factory=list, max_length=100)


class AttendanceDecision(BaseModel):
    decision: Literal["approve", "reject"]
    reason: str | None = Field(default=None, max_length=1000)


class AttendanceCorrectionRequest(BaseModel):
    requestedCheckInAt: datetime | None = None
    requestedCheckOutAt: datetime | None = None
    reason: str = Field(min_length=1, max_length=1000)

    @model_validator(mode="after")
    def require_timestamp(self):
        if self.requestedCheckInAt is None and self.requestedCheckOutAt is None:
            raise ValueError("At least one corrected timestamp is required")
        return self


class AttendanceCorrectionDecision(AttendanceDecision):
    pass


class AttendanceRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID = Field(default_factory=uuid4)
    employeeId: UUID
    workDate: date
    status: AttendanceStatus = AttendanceStatus.PENDING
    isHoliday: bool = False
    holidayName: str | None = None
    checkInAt: datetime | None = None
    checkOutAt: datetime | None = None
    workedMinutes: int = 0
    unpaidBreaks: list[AttendanceBreak] = Field(default_factory=list)
    officeDate: date | None = None
    isLate: bool | None = None
    dayClassification: Literal["Full Day", "Half Day", "Short Day", "Holiday", "Weekly Off", "Approved Leave"] | None = None
    source: str = "Manual"
    deviceId: UUID | None = None
    deviceEventIds: list[str] = Field(default_factory=list)
    decisionBy: UUID | None = None
    decisionAt: datetime | None = None
    decisionReason: str | None = None
    correctionStatus: str | None = None
    correctionRequest: AttendanceCorrectionRequest | None = None
    correctionDecisionReason: str | None = None
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)
