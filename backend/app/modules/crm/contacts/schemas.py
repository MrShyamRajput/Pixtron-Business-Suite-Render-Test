from __future__ import annotations

from datetime import date as CalendarDate, datetime, time as ClockTime, timezone
from typing import Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, Field, field_validator, model_validator


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class ContactEmail(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    primary: bool = False
    optedOut: bool = False
    invalid: bool = False

    @field_validator("email")
    @classmethod
    def valid_email_shape(cls, value: str) -> str:
        value = value.strip().lower()
        if "@" not in value or "." not in value.rsplit("@", 1)[-1]:
            raise ValueError("A valid email address is required")
        return value


class ContactAddress(BaseModel):
    street: str | None = None
    city: str | None = None
    state: str | None = None
    postalCode: str | None = None
    country: str | None = None


class ContactCreate(BaseModel):
    salutation: str | None = Field(default=None, max_length=40)
    firstName: str = Field(min_length=1, max_length=100)
    lastName: str = Field(min_length=1, max_length=100)
    mobile: str | None = Field(default=None, max_length=40)
    department: str | None = Field(default=None, max_length=120)
    accountId: UUID | None = None
    emails: list[ContactEmail] = Field(default_factory=list)
    primaryAddress: ContactAddress | None = None
    otherAddress: ContactAddress | None = None
    copyPrimaryAddress: bool = False
    description: str | None = Field(default=None, max_length=10_000)
    assignedTo: str | None = Field(default=None, max_length=200)
    leadSource: str | None = Field(default=None, max_length=100)
    notes: str | None = Field(default=None, max_length=10_000)

    @field_validator("firstName", "lastName")
    @classmethod
    def nonblank_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name cannot be blank")
        return value

    @model_validator(mode="after")
    def apply_primary_address_and_validate_emails(self) -> "ContactCreate":
        if sum(email.primary for email in self.emails) > 1:
            raise ValueError("Only one email can be primary")
        if self.copyPrimaryAddress:
            self.otherAddress = self.primaryAddress.model_copy(deep=True) if self.primaryAddress else None
        return self


class ContactUpdate(BaseModel):
    """PATCH payload; omitted properties retain their current values."""
    salutation: str | None = Field(default=None, max_length=40)
    firstName: str | None = Field(default=None, min_length=1, max_length=100)
    lastName: str | None = Field(default=None, min_length=1, max_length=100)
    mobile: str | None = Field(default=None, max_length=40)
    department: str | None = Field(default=None, max_length=120)
    accountId: UUID | None = None
    emails: list[ContactEmail] | None = None
    primaryAddress: ContactAddress | None = None
    otherAddress: ContactAddress | None = None
    copyPrimaryAddress: bool | None = None
    description: str | None = Field(default=None, max_length=10_000)
    assignedTo: str | None = Field(default=None, max_length=200)
    leadSource: str | None = Field(default=None, max_length=100)
    notes: str | None = Field(default=None, max_length=10_000)

    @model_validator(mode="after")
    def required_values_cannot_be_cleared(self) -> "ContactUpdate":
        for name in ("firstName", "lastName"):
            value = getattr(self, name)
            if name in self.model_fields_set and (value is None or not value.strip()):
                raise ValueError(f"{name} cannot be blank or null")
        if "emails" in self.model_fields_set and self.emails is None:
            raise ValueError("emails must be a list; use an empty list to clear it")
        return self


class ContactNote(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    text: str = Field(min_length=1, max_length=10_000)
    createdAt: datetime = Field(default_factory=utc_now)


class ContactNoteUpdate(BaseModel):
    text: str = Field(min_length=1, max_length=10_000)


class ContactRecord(ContactCreate):
    id: UUID = Field(default_factory=uuid4)
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)
    archivedAt: datetime | None = None
    noteEntries: list[ContactNote] = Field(default_factory=list)


class CommunicationCreate(BaseModel):
    type: Literal["Call", "Email", "Meeting", "WhatsApp"]
    date: CalendarDate
    time: ClockTime
    subject: str = Field(min_length=1, max_length=250)
    description: str | None = Field(default=None, max_length=10_000)
    employee: str | None = Field(default=None, max_length=200)
    status: str = Field(min_length=1, max_length=80)

    @field_validator("subject", "status")
    @classmethod
    def nonblank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value


class CommunicationRecord(CommunicationCreate):
    id: UUID = Field(default_factory=uuid4)
    contactId: UUID
    createdAt: datetime = Field(default_factory=utc_now)


class CommunicationUpdate(BaseModel):
    type: Literal["Call", "Email", "Meeting", "WhatsApp"] | None = None
    date: CalendarDate | None = None
    time: ClockTime | None = None
    subject: str | None = Field(default=None, min_length=1, max_length=250)
    description: str | None = Field(default=None, max_length=10_000)
    employee: str | None = Field(default=None, max_length=200)
    status: str | None = Field(default=None, min_length=1, max_length=80)

    @field_validator("subject", "status")
    @classmethod
    def supplied_text_must_not_be_blank(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value

    @model_validator(mode="after")
    def patch_must_contain_changes(self) -> "CommunicationUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one communication field must be supplied")
        return self


class ContactNoteCreate(BaseModel):
    text: str = Field(min_length=1, max_length=10_000)

    @field_validator("text")
    @classmethod
    def nonblank_note(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Note cannot be blank")
        return value


class ContactBulkDelete(BaseModel):
    ids: list[UUID] = Field(min_length=1)


class ContactHistoryEntry(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    contactId: UUID
    actorId: UUID | None = None
    action: str
    details: str
    occurredAt: datetime = Field(default_factory=utc_now)


class ContactPage(BaseModel):
    items: list[ContactRecord]
    total: int
    page: int
    limit: int
    pages: int


class BulkDeleteResult(BaseModel):
    deletedIds: list[UUID]
    notFoundIds: list[UUID]


class ContactImportResult(BaseModel):
    imported: int
    contacts: list[ContactRecord]
