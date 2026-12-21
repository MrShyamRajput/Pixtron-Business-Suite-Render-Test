from datetime import datetime, timezone
from decimal import Decimal
from enum import StrEnum
from uuid import UUID, uuid4

from pydantic import BaseModel, Field, field_validator, model_validator


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class AccountType(StrEnum):
    CUSTOMER = "Customer"
    PROSPECT = "Prospect"
    PARTNER = "Partner"
    VENDOR = "Vendor"


class AccountAddress(BaseModel):
    street: str | None = None
    city: str | None = None
    state: str | None = None
    postalCode: str | None = None
    country: str | None = None


class AccountEmail(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    primary: bool = False

    @field_validator("email")
    @classmethod
    def valid_account_email(cls, value: str) -> str:
        value = value.strip().lower()
        if "@" not in value or "." not in value.rsplit("@", 1)[-1]:
            raise ValueError("A valid email address is required")
        return value


class AccountCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    type: AccountType
    industry: str | None = Field(default=None, max_length=120)
    email: str | None = Field(default=None, max_length=254)
    emails: list[AccountEmail] = Field(default_factory=list)
    phone: str | None = Field(default=None, max_length=40)
    country: str | None = Field(default=None, max_length=100)
    website: str | None = Field(default=None, max_length=500)
    gstin: str | None = Field(default=None, max_length=30)
    annualRevenue: Decimal | None = Field(default=None, ge=0, max_digits=16, decimal_places=2)
    billingAddress: AccountAddress | None = None
    shippingAddress: AccountAddress | None = None
    notes: str | None = Field(default=None, max_length=10_000)
    assignedTo: str | None = Field(default=None, max_length=200)

    @field_validator("name")
    @classmethod
    def nonblank_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Account name cannot be blank")
        return value

    @field_validator("email")
    @classmethod
    def valid_email_shape(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        value = value.strip().lower()
        if "@" not in value or "." not in value.rsplit("@", 1)[-1]:
            raise ValueError("A valid email address is required")
        return value

    @model_validator(mode="after")
    def primary_email_alias(self) -> "AccountCreate":
        if len([entry for entry in self.emails if entry.primary]) > 1:
            raise ValueError("Only one account email can be primary")
        if self.emails:
            if not any(entry.primary for entry in self.emails):
                self.emails[0].primary = True
            primary = next(entry.email for entry in self.emails if entry.primary)
            if self.email is not None and self.email != primary:
                raise ValueError("email must match the primary entry in emails")
            self.email = primary
        elif self.email:
            self.emails = [AccountEmail(email=self.email, primary=True)]
        return self


class AccountUpdate(BaseModel):
    """PATCH payload; omitted properties retain their current values."""
    name: str | None = Field(default=None, min_length=1, max_length=200)
    type: AccountType | None = None
    industry: str | None = Field(default=None, max_length=120)
    email: str | None = Field(default=None, max_length=254)
    emails: list[AccountEmail] | None = None
    phone: str | None = Field(default=None, max_length=40)
    country: str | None = Field(default=None, max_length=100)
    website: str | None = Field(default=None, max_length=500)
    gstin: str | None = Field(default=None, max_length=30)
    annualRevenue: Decimal | None = Field(default=None, ge=0, max_digits=16, decimal_places=2)
    billingAddress: AccountAddress | None = None
    shippingAddress: AccountAddress | None = None
    notes: str | None = Field(default=None, max_length=10_000)
    assignedTo: str | None = Field(default=None, max_length=200)

    @field_validator("name")
    @classmethod
    def supplied_name_must_not_be_blank(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Account name cannot be blank")
        return value.strip() if value is not None else None

    @model_validator(mode="after")
    def type_cannot_be_cleared(self) -> "AccountUpdate":
        if "type" in self.model_fields_set and self.type is None:
            raise ValueError("Account type cannot be null")
        if "emails" in self.model_fields_set:
            if self.emails is None:
                raise ValueError("emails must be a list; use an empty list to clear it")
            if len([entry for entry in self.emails if entry.primary]) > 1:
                raise ValueError("Only one account email can be primary")
            if self.emails:
                if not any(entry.primary for entry in self.emails):
                    self.emails[0].primary = True
                primary = next(entry.email for entry in self.emails if entry.primary)
                if self.email is not None and self.email != primary:
                    raise ValueError("email must match the primary entry in emails")
                self.email = primary
            else:
                self.email = None
        return self


class AccountRecord(AccountCreate):
    id: UUID = Field(default_factory=uuid4)
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)
    archivedAt: datetime | None = None


class AccountTypeUpdate(BaseModel):
    type: AccountType


class AccountNoteCreate(BaseModel):
    text: str = Field(min_length=1, max_length=10_000)

    @field_validator("text")
    @classmethod
    def nonblank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Note cannot be blank")
        return value


class AccountNote(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    text: str
    createdAt: datetime = Field(default_factory=utc_now)


class AccountHistoryEntry(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    accountId: UUID
    actorId: UUID | None = None
    action: str
    details: str
    occurredAt: datetime = Field(default_factory=utc_now)


class AccountBulkDelete(BaseModel):
    ids: list[UUID] = Field(min_length=1)


class AccountContactLinkRequest(BaseModel):
    contactIds: list[UUID] = Field(min_length=1)


class AccountContactLinks(BaseModel):
    accountId: UUID
    contactIds: list[UUID]


class AccountPage(BaseModel):
    items: list[AccountRecord]
    total: int
    page: int
    limit: int
    pages: int


class BulkDeleteResult(BaseModel):
    archivedIds: list[UUID]
    notFoundIds: list[UUID]


class AccountImportResult(BaseModel):
    imported: int
    accounts: list[AccountRecord]
