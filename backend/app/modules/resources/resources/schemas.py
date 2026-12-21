from datetime import date, datetime, timezone
from decimal import Decimal
from enum import Enum
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, model_validator


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class ResourceCategory(str, Enum):
    LAPTOP = "Laptop"
    COMPUTER = "Computer"
    MACHINE = "Machine"
    SOFTWARE_LICENSE = "Software License"
    TOOL = "Tool"
    OTHER = "Other"


class ResourceStatus(str, Enum):
    AVAILABLE = "Available"
    ALLOCATED = "Allocated"
    UNDER_MAINTENANCE = "Under Maintenance"
    UNAVAILABLE = "Unavailable"


class ResourceBase(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    assetTag: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=160)
    category: ResourceCategory
    description: str | None = Field(default=None, max_length=2000)
    manufacturer: str | None = Field(default=None, max_length=120)
    model: str | None = Field(default=None, max_length=120)
    serialNumber: str | None = Field(default=None, max_length=120)
    purchaseDate: date | None = None
    warrantyEndDate: date | None = None
    purchaseCost: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    currency: str = Field(default="INR", min_length=3, max_length=3, pattern="^[A-Z]{3}$")
    location: str | None = Field(default=None, max_length=160)
    notes: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validate_dates(self):
        if self.purchaseDate and self.warrantyEndDate and self.warrantyEndDate < self.purchaseDate:
            raise ValueError("warrantyEndDate cannot be earlier than purchaseDate")
        return self


class ResourceCreate(ResourceBase):
    initialStatus: ResourceStatus = ResourceStatus.AVAILABLE

    @model_validator(mode="after")
    def prevent_initial_allocated_status(self):
        if self.initialStatus == ResourceStatus.ALLOCATED:
            raise ValueError("A resource can become Allocated only through the allocation workflow")
        return self


class ResourceUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    assetTag: str | None = Field(default=None, min_length=1, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=160)
    category: ResourceCategory | None = None
    description: str | None = Field(default=None, max_length=2000)
    manufacturer: str | None = Field(default=None, max_length=120)
    model: str | None = Field(default=None, max_length=120)
    serialNumber: str | None = Field(default=None, max_length=120)
    purchaseDate: date | None = None
    warrantyEndDate: date | None = None
    purchaseCost: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    currency: str | None = Field(default=None, min_length=3, max_length=3, pattern="^[A-Z]{3}$")
    location: str | None = Field(default=None, max_length=160)
    notes: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validate_fields(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if self.purchaseDate and self.warrantyEndDate and self.warrantyEndDate < self.purchaseDate:
            raise ValueError("warrantyEndDate cannot be earlier than purchaseDate")
        return self


class ResourceRecord(ResourceBase):
    id: UUID = Field(default_factory=uuid4)
    status: ResourceStatus = ResourceStatus.AVAILABLE
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)
    archivedAt: datetime | None = None


class ResourcePage(BaseModel):
    items: list[ResourceRecord]
    total: int
    page: int
    limit: int
    pages: int


class ResourceAvailability(BaseModel):
    resourceId: UUID
    status: ResourceStatus
    isAvailable: bool
    checkedAt: datetime = Field(default_factory=utc_now)


class ResourceStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    status: ResourceStatus
    reason: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def allocation_is_workflow_only(self):
        if self.status == ResourceStatus.ALLOCATED:
            raise ValueError("Use the allocation endpoint to set Allocated status")
        return self


class AvailabilityEvent(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    resourceId: UUID
    previousStatus: ResourceStatus
    status: ResourceStatus
    reason: str | None = None
    changedAt: datetime = Field(default_factory=utc_now)
