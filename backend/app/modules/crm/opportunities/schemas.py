from datetime import date, datetime, timezone
from decimal import Decimal
from enum import StrEnum
from uuid import UUID, uuid4

from pydantic import BaseModel, Field, field_validator, model_validator


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class OpportunityStage(StrEnum):
    LEAD_TO_OPPORTUNITY = "Lead to Opportunity"
    TECHNICAL_APPLICATION = "Technical Application"
    SOLUTION_ACCEPTED = "Solution Accepted"
    QUOTATION_SUBMITTED = "Quotation Submitted"
    PURCHASE_ORDER_AWAITED = "Purchase Order Awaited"
    # Retained to accept existing API records and clients.
    PROSPECT = "Prospect"
    QUALIFIED = "Qualified"
    PROPOSAL = "Proposal"
    NEGOTIATION = "Negotiation"
    CLOSED_WON = "Closed Won"
    CLOSED_LOST = "Closed Lost"


class OpportunityCreate(BaseModel):
    opportunityName: str = Field(min_length=1, max_length=200)
    accountName: str | None = Field(default=None, min_length=1, max_length=200)
    # Stable CRM relationship; optional to preserve existing clients that only send accountName.
    accountId: UUID | None = None
    sourceLeadId: UUID | None = None
    currency: str = Field(min_length=1, max_length=12)
    amount: Decimal = Field(ge=0, max_digits=16, decimal_places=2)
    closeDate: date
    stage: OpportunityStage
    type: str | None = Field(default=None, max_length=100)
    leadSource: str | None = Field(default=None, max_length=100)
    campaign: str | None = Field(default=None, max_length=200)
    assignedTo: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=10_000)

    @field_validator("opportunityName", "currency")
    @classmethod
    def trim_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value

    @field_validator("accountName")
    @classmethod
    def trim_account_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value

    @model_validator(mode="after")
    def require_account_reference(self) -> "OpportunityCreate":
        if self.accountId is None and self.accountName is None and self.sourceLeadId is None:
            raise ValueError("Supply accountId, accountName, or sourceLeadId")
        return self


class OpportunityUpdate(OpportunityCreate):
    pass


class OpportunityRecord(OpportunityCreate):
    id: UUID = Field(default_factory=uuid4)
    opportunityCode: str
    sourceLeadCode: str | None = None
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)


class OpportunityStageUpdate(BaseModel):
    stage: OpportunityStage


class OpportunityBulkDelete(BaseModel):
    ids: list[UUID] = Field(min_length=1)


class OpportunityHistoryEntry(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    opportunityId: UUID
    actorId: UUID | None = None
    action: str
    details: str
    occurredAt: datetime = Field(default_factory=utc_now)


class OpportunityPage(BaseModel):
    items: list[OpportunityRecord]
    total: int
    page: int
    limit: int
    pages: int


class OpportunitySummary(BaseModel):
    totalOpportunities: int
    activeDeals: int
    weightedPipeline: Decimal
    wonThisYear: int


class BulkDeleteResult(BaseModel):
    deletedIds: list[UUID]
    notFoundIds: list[UUID]


class OpportunityImportResult(BaseModel):
    imported: int
    opportunities: list[OpportunityRecord]
