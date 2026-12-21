from __future__ import annotations

from datetime import date, date as CalendarDate, datetime, time, time as ClockTime, timezone
from enum import StrEnum
from uuid import UUID, uuid4

from pydantic import BaseModel, Field, field_validator, model_validator


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class FollowUpTab(StrEnum):
    ALL = "All"
    TODAY = "Today"
    UPCOMING = "Upcoming"
    OVERDUE = "Overdue"
    COMPLETED = "Completed"


class FollowUpStatus(StrEnum):
    PENDING = "Pending"
    COMPLETED = "Completed"
    CANCELLED = "Cancelled"


class RelatedRecordType(StrEnum):
    LEAD = "Lead"
    CONTACT = "Contact"
    ACCOUNT = "Account"


class FollowUpCreate(BaseModel):
    customerName: str = Field(min_length=1, max_length=200)
    companyName: str | None = Field(default=None, max_length=200)
    title: str = Field(min_length=1, max_length=250)
    type: str = Field(min_length=1, max_length=100)
    date: date
    time: time
    assignedTo: str | None = Field(default=None, max_length=200)
    reminder: str | None = Field(default=None, max_length=200)
    reminderAt: datetime | None = None
    relatedRecordType: RelatedRecordType | None = None
    relatedRecordId: UUID | None = None
    description: str | None = Field(default=None, max_length=10_000)

    @field_validator("customerName", "title", "type")
    @classmethod
    def nonblank_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value

    @field_validator("reminderAt")
    @classmethod
    def reminder_timestamp_is_utc(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return value
        if value.tzinfo is None:
            raise ValueError("reminderAt must include a timezone")
        return value.astimezone(timezone.utc)

    @model_validator(mode="after")
    def related_reference_is_complete(self) -> "FollowUpCreate":
        if (self.relatedRecordType is None) != (self.relatedRecordId is None):
            raise ValueError("relatedRecordType and relatedRecordId must be supplied together")
        return self


class FollowUpUpdate(BaseModel):
    """PATCH payload; omitted properties retain their current values."""
    customerName: str | None = Field(default=None, min_length=1, max_length=200)
    companyName: str | None = Field(default=None, max_length=200)
    title: str | None = Field(default=None, min_length=1, max_length=250)
    type: str | None = Field(default=None, min_length=1, max_length=100)
    date: CalendarDate | None = None
    time: ClockTime | None = None
    assignedTo: str | None = Field(default=None, max_length=200)
    reminder: str | None = Field(default=None, max_length=200)
    reminderAt: datetime | None = None
    relatedRecordType: RelatedRecordType | None = None
    relatedRecordId: UUID | None = None
    description: str | None = Field(default=None, max_length=10_000)

    @model_validator(mode="after")
    def required_values_cannot_be_cleared(self) -> "FollowUpUpdate":
        for name in ("customerName", "title", "type", "date", "time"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null")
        for name in ("customerName", "title", "type"):
            if name in self.model_fields_set and not getattr(self, name).strip():
                raise ValueError(f"{name} cannot be blank")
        if ("relatedRecordType" in self.model_fields_set) != ("relatedRecordId" in self.model_fields_set):
            raise ValueError("relatedRecordType and relatedRecordId must be updated together")
        if self.reminderAt is not None and self.reminderAt.tzinfo is None:
            raise ValueError("reminderAt must include a timezone")
        if self.reminderAt is not None:
            self.reminderAt = self.reminderAt.astimezone(timezone.utc)
        return self


class FollowUpRecord(FollowUpCreate):
    id: UUID = Field(default_factory=uuid4)
    status: FollowUpStatus = FollowUpStatus.PENDING
    completionNotes: str | None = None
    completedAt: datetime | None = None
    cancelledAt: datetime | None = None
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)


class FollowUpAssignment(BaseModel):
    assignedTo: str = Field(min_length=1, max_length=200)

    @field_validator("assignedTo")
    @classmethod
    def nonblank_assignee(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Assignee cannot be blank")
        return value


class FollowUpReschedule(BaseModel):
    date: date
    time: time
    reminder: str | None = Field(max_length=200)
    reminderAt: datetime | None = None

    @field_validator("reminderAt")
    @classmethod
    def rescheduled_reminder_is_utc(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return value
        if value.tzinfo is None:
            raise ValueError("reminderAt must include a timezone")
        return value.astimezone(timezone.utc)


class FollowUpComplete(BaseModel):
    completionNotes: str | None = Field(default=None, max_length=10_000)


class FollowUpBulkDelete(BaseModel):
    ids: list[UUID] = Field(min_length=1)


class FollowUpHistoryEntry(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    followUpId: UUID
    actorId: UUID | None = None
    action: str
    details: str
    occurredAt: datetime = Field(default_factory=utc_now)


class FollowUpPage(BaseModel):
    items: list[FollowUpRecord]
    total: int
    page: int
    limit: int
    pages: int


class FollowUpSummary(BaseModel):
    all: int
    today: int
    upcoming: int
    overdue: int
    completed: int


class BulkDeleteResult(BaseModel):
    cancelledIds: list[UUID]
    notFoundIds: list[UUID]
