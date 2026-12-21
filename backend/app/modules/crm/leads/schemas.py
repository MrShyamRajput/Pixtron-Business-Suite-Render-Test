from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class LeadEmail(BaseModel):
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


class LeadAddress(BaseModel):
    street: str | None = None
    city: str | None = None
    state: str | None = None
    postalCode: str | None = None
    country: str | None = None


class LeadNote(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    text: str = Field(min_length=1, max_length=10_000)
    createdAt: datetime = Field(default_factory=utc_now)


class LeadActivityCreate(BaseModel):
    type: str = Field(min_length=1, max_length=80)
    subject: str = Field(min_length=1, max_length=250)
    description: str | None = Field(default=None, max_length=10_000)
    occurredAt: datetime = Field(default_factory=utc_now)
    employee: str | None = Field(default=None, max_length=200)

    @field_validator("type", "subject")
    @classmethod
    def activity_text_is_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value

    @field_validator("occurredAt")
    @classmethod
    def activity_time_is_utc(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            raise ValueError("occurredAt must include a timezone")
        return value.astimezone(timezone.utc)


class LeadActivity(LeadActivityCreate):
    id: UUID = Field(default_factory=uuid4)
    leadId: UUID
    createdAt: datetime = Field(default_factory=utc_now)


class LeadCreate(BaseModel):
    salutation: str | None = None
    firstName: str = Field(min_length=1, max_length=100)
    lastName: str = Field(min_length=1, max_length=100)
    mobile: str | None = Field(default=None, max_length=40)
    department: str | None = Field(default=None, max_length=120)
    accountName: str | None = Field(default=None, max_length=200)
    website: str | None = Field(default=None, max_length=500)
    emails: list[LeadEmail] = Field(default_factory=list)
    primaryAddress: LeadAddress | None = None
    copyFromPrimary: bool = False
    otherAddress: LeadAddress | None = None
    description: str | None = Field(default=None, max_length=10_000)
    status: str = Field(default="New", min_length=1, max_length=80)
    source: str | None = Field(default=None, max_length=100)
    statusDescription: str | None = Field(default=None, max_length=2_000)
    sourceDescription: str | None = Field(default=None, max_length=2_000)
    opportunityAmount: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    referredBy: str | None = Field(default=None, max_length=200)
    assignedTo: str | None = Field(default=None, max_length=200)
    salesAssigneeId: UUID | None = None
    technicalAssigneeId: UUID | None = None
    referredByEmployeeId: UUID | None = None
    externalReferral: str | None = Field(default=None, max_length=200)
    followUpAt: datetime | None = None
    interestedProductOrService: str | None = Field(default=None, max_length=500)
    notQualifiedReason: str | None = Field(default=None, max_length=2_000)
    nurtureCategory: str | None = Field(default=None, max_length=120)
    lastContactedAt: datetime | None = None
    nextFollowUpActivity: str | None = Field(default=None, max_length=2_000)
    leadScore: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    notes: str | None = Field(default=None, max_length=10_000)

    @field_validator("firstName", "lastName", "status")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value

    @field_validator("followUpAt", "lastContactedAt")
    @classmethod
    def normalize_follow_up(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("followUpAt must include a timezone")
        return value.astimezone(timezone.utc)

    @model_validator(mode="after")
    def one_primary_email(self) -> "LeadCreate":
        if sum(email.primary for email in self.emails) > 1:
            raise ValueError("Only one email can be primary")
        if self.status.casefold() == "nurture" and (not self.notQualifiedReason or self.followUpAt is None):
            raise ValueError("A Nurture lead requires notQualifiedReason and followUpAt")
        if self.copyFromPrimary:
            self.otherAddress = self.primaryAddress.model_copy(deep=True) if self.primaryAddress else None
        return self


class LeadUpdate(BaseModel):
    """PATCH payload; omitted properties retain their current values."""
    salutation: str | None = None
    firstName: str | None = Field(default=None, min_length=1, max_length=100)
    lastName: str | None = Field(default=None, min_length=1, max_length=100)
    mobile: str | None = Field(default=None, max_length=40)
    department: str | None = Field(default=None, max_length=120)
    accountName: str | None = Field(default=None, max_length=200)
    website: str | None = Field(default=None, max_length=500)
    emails: list[LeadEmail] | None = None
    primaryAddress: LeadAddress | None = None
    copyFromPrimary: bool | None = None
    otherAddress: LeadAddress | None = None
    description: str | None = Field(default=None, max_length=10_000)
    status: str | None = Field(default=None, min_length=1, max_length=80)
    source: str | None = Field(default=None, max_length=100)
    statusDescription: str | None = Field(default=None, max_length=2_000)
    sourceDescription: str | None = Field(default=None, max_length=2_000)
    opportunityAmount: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    referredBy: str | None = Field(default=None, max_length=200)
    assignedTo: str | None = Field(default=None, max_length=200)
    salesAssigneeId: UUID | None = None
    technicalAssigneeId: UUID | None = None
    referredByEmployeeId: UUID | None = None
    externalReferral: str | None = Field(default=None, max_length=200)
    followUpAt: datetime | None = None
    interestedProductOrService: str | None = Field(default=None, max_length=500)
    notQualifiedReason: str | None = Field(default=None, max_length=2_000)
    nurtureCategory: str | None = Field(default=None, max_length=120)
    lastContactedAt: datetime | None = None
    nextFollowUpActivity: str | None = Field(default=None, max_length=2_000)
    leadScore: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    notes: str | None = Field(default=None, max_length=10_000)

    @field_validator("status")
    @classmethod
    def strip_status(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None

    @model_validator(mode="after")
    def required_values_cannot_be_cleared(self) -> "LeadUpdate":
        for name in ("firstName", "lastName", "status"):
            value = getattr(self, name)
            if name in self.model_fields_set and (value is None or not value.strip()):
                raise ValueError(f"{name} cannot be blank or null")
        if "emails" in self.model_fields_set and self.emails is None:
            raise ValueError("emails must be a list; use an empty list to clear it")
        return self

    @field_validator("followUpAt", "lastContactedAt")
    @classmethod
    def normalize_follow_up(cls, value: datetime | None) -> datetime | None:
        if value is not None:
            if value.tzinfo is None:
                raise ValueError("followUpAt must include a timezone")
            return value.astimezone(timezone.utc)
        return value


class LeadRecord(LeadCreate):
    model_config = ConfigDict(from_attributes=True)
    id: UUID = Field(default_factory=uuid4)
    # Human-readable CRM identifier. UUID `id` remains the stable resource key.
    leadCode: str
    convertedAccountId: UUID | None = None
    convertedContactId: UUID | None = None
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)
    archivedAt: datetime | None = None
    notes: str | None = None
    noteEntries: list[LeadNote] = Field(default_factory=list)
    activities: list[LeadActivity] = Field(default_factory=list)
    qualificationOutcome: str | None = None
    requalificationStatus: str | None = None


class LeadNurtureInput(BaseModel):
    """Details required to move an evaluated, unqualified lead into Nurture."""
    model_config = ConfigDict(extra="forbid")
    notQualifiedReason: str = Field(min_length=1, max_length=2_000)
    interestedProductOrService: str | None = Field(default=None, max_length=500)
    nurtureCategory: str | None = Field(default=None, max_length=120)
    followUpAt: datetime
    assignedTo: str | None = Field(default=None, max_length=200)
    lastContactedAt: datetime | None = None
    nextFollowUpActivity: str | None = Field(default=None, max_length=2_000)
    leadScore: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)

    @field_validator("assignedTo")
    @classmethod
    def assigned_salesperson_not_blank(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("assignedTo cannot be blank")
        return value

    @field_validator("notQualifiedReason")
    @classmethod
    def reason_is_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("A reason for not qualifying the lead is required")
        return value

    @field_validator("followUpAt", "lastContactedAt")
    @classmethod
    def nurture_timestamps_are_utc(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return value
        if value.tzinfo is None:
            raise ValueError("Timestamp must include a timezone")
        return value.astimezone(timezone.utc)


class LeadRequalificationInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    outcome: str = Field(pattern="^(Qualified|Still Not Qualified)$")
    contactedAt: datetime = Field(default_factory=utc_now)
    nextFollowUpAt: datetime | None = None
    nextFollowUpActivity: str | None = Field(default=None, max_length=2_000)
    notes: str | None = Field(default=None, max_length=10_000)

    @field_validator("notes")
    @classmethod
    def strip_optional_note(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("notes cannot be blank")
        return value

    @field_validator("contactedAt", "nextFollowUpAt")
    @classmethod
    def requalification_timestamps_are_utc(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return value
        if value.tzinfo is None:
            raise ValueError("Timestamp must include a timezone")
        return value.astimezone(timezone.utc)

    @model_validator(mode="after")
    def still_unqualified_requires_next_follow_up(self) -> "LeadRequalificationInput":
        if self.outcome == "Still Not Qualified" and self.nextFollowUpAt is None:
            raise ValueError("nextFollowUpAt is required when the lead is still not qualified")
        return self


class LeadAssignment(BaseModel):
    assignedTo: str = Field(min_length=1, max_length=200)

    @field_validator("assignedTo")
    @classmethod
    def nonblank_assignee(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Assignee cannot be blank")
        return value


class LeadStatusUpdate(BaseModel):
    status: str = Field(min_length=1, max_length=80)

    @field_validator("status")
    @classmethod
    def nonblank_status(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Status cannot be blank")
        return value.strip()


class LeadNoteCreate(BaseModel):
    text: str = Field(min_length=1, max_length=10_000)

    @field_validator("text")
    @classmethod
    def nonblank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Note cannot be blank")
        return value.strip()


class LeadBulkDelete(BaseModel):
    ids: list[UUID] = Field(min_length=1)


class LeadHistoryEntry(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    leadId: UUID
    actorId: UUID | None = None
    action: str
    details: str
    occurredAt: datetime = Field(default_factory=utc_now)


class LeadPage(BaseModel):
    items: list[LeadRecord]
    total: int
    page: int
    limit: int
    pages: int


class LeadSummary(BaseModel):
    total: int
    byStatus: dict[str, int]


class BulkDeleteResult(BaseModel):
    deletedIds: list[UUID]
    notFoundIds: list[UUID]


class LeadImportResult(BaseModel):
    imported: int
    skippedDuplicates: int = 0
    leads: list[LeadRecord]


class LeadConvertInput(BaseModel):
    convertAccount: bool = True
    convertContact: bool = True

    @model_validator(mode="after")
    def at_least_one_target(self) -> "LeadConvertInput":
        if not self.convertAccount and not self.convertContact:
            raise ValueError("Select Account or Contact for conversion")
        return self


class LeadConversionResult(BaseModel):
    lead: LeadRecord
    accountId: UUID | None = None
    contactId: UUID | None = None
    accountCreated: bool = False
    contactCreated: bool = False
