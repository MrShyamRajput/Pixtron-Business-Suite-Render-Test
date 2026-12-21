from datetime import datetime, timezone
from enum import Enum
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, model_validator


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class AssigneeType(str, Enum):
    EMPLOYEE = "Employee"
    TEAM = "Team"


class AllocationStatus(str, Enum):
    ACTIVE = "Active"
    RETURNED = "Returned"
    TRANSFERRED = "Transferred"
    REALLOCATED = "Reallocated"


class Assignee(BaseModel):
    model_config = ConfigDict(extra="forbid")

    assigneeType: AssigneeType
    assigneeId: UUID


class AllocationIssue(Assignee):
    issuedAt: datetime | None = None
    expectedReturnAt: datetime | None = None
    notes: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def dates_are_ordered(self):
        if self.issuedAt:
            if self.issuedAt.tzinfo is None:
                raise ValueError("issuedAt must include a timezone")
            self.issuedAt = self.issuedAt.astimezone(timezone.utc)
        if self.expectedReturnAt:
            if self.expectedReturnAt.tzinfo is None:
                raise ValueError("expectedReturnAt must include a timezone")
            self.expectedReturnAt = self.expectedReturnAt.astimezone(timezone.utc)
        if self.issuedAt and self.expectedReturnAt and self.expectedReturnAt < self.issuedAt:
            raise ValueError("expectedReturnAt cannot be before issuedAt")
        return self


class AllocationReturn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    returnedAt: datetime | None = None
    notes: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def return_time_is_aware(self):
        if self.returnedAt:
            if self.returnedAt.tzinfo is None:
                raise ValueError("returnedAt must include a timezone")
            self.returnedAt = self.returnedAt.astimezone(timezone.utc)
        return self


class AllocationTransfer(Assignee):
    transferredAt: datetime | None = None
    expectedReturnAt: datetime | None = None
    notes: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def transfer_times_are_aware(self):
        if self.transferredAt:
            if self.transferredAt.tzinfo is None:
                raise ValueError("transferredAt must include a timezone")
            self.transferredAt = self.transferredAt.astimezone(timezone.utc)
        if self.expectedReturnAt:
            if self.expectedReturnAt.tzinfo is None:
                raise ValueError("expectedReturnAt must include a timezone")
            self.expectedReturnAt = self.expectedReturnAt.astimezone(timezone.utc)
        if self.transferredAt and self.expectedReturnAt and self.expectedReturnAt < self.transferredAt:
            raise ValueError("expectedReturnAt cannot be before transferredAt")
        return self


class AllocationEvent(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    action: str
    fromAssigneeType: AssigneeType | None = None
    fromAssigneeId: UUID | None = None
    toAssigneeType: AssigneeType | None = None
    toAssigneeId: UUID | None = None
    occurredAt: datetime = Field(default_factory=utc_now)
    notes: str | None = None


class AllocationRecord(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    resourceId: UUID
    assigneeType: AssigneeType
    assigneeId: UUID
    status: AllocationStatus = AllocationStatus.ACTIVE
    issuedAt: datetime = Field(default_factory=utc_now)
    expectedReturnAt: datetime | None = None
    returnedAt: datetime | None = None
    endedAt: datetime | None = None
    notes: str | None = None
    events: list[AllocationEvent] = Field(default_factory=list)
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)


class AllocationPage(BaseModel):
    items: list[AllocationRecord]
    total: int
    page: int
    limit: int
    pages: int
