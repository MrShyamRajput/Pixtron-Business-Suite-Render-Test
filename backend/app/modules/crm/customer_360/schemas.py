from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.modules.crm.accounts.schemas import AccountHistoryEntry, AccountNote, AccountRecord
from app.modules.crm.contacts.schemas import CommunicationRecord, ContactRecord
from app.modules.crm.opportunities.schemas import OpportunityRecord
from app.modules.crm.followups.schemas import FollowUpRecord
from app.modules.crm.sales_compat import InvoiceRecord
from app.modules.crm.sales_compat import QuotationRecord
from app.modules.crm.sales_compat import SalesOrderRecord


class Account360Activity(BaseModel):
    id: UUID
    occurredAt: datetime
    type: str
    title: str
    description: str | None = None
    actorId: UUID | None = None
    relatedEntityId: UUID | None = None
    relatedEntityType: str | None = None


class Account360Counts(BaseModel):
    contacts: int = 0
    activities: int = 0
    documents: int = 0
    quotations: int = 0
    opportunities: int = 0
    salesOrders: int = 0
    invoices: int = 0


class Account360IntegrationState(BaseModel):
    sales: str = "Not connected"
    documents: str = "Not connected"
    financePayments: str = "Not connected"
    projects: str = "Not connected"
    supportTickets: str = "Not connected"


class Account360Response(BaseModel):
    account: AccountRecord
    contacts: list[ContactRecord] = Field(default_factory=list)
    opportunities: list[OpportunityRecord] = Field(default_factory=list)
    quotations: list[QuotationRecord] = Field(default_factory=list)
    salesOrders: list[SalesOrderRecord] = Field(default_factory=list)
    invoices: list[InvoiceRecord] = Field(default_factory=list)
    communications: list[CommunicationRecord] = Field(default_factory=list)
    followUps: list[FollowUpRecord] = Field(default_factory=list)
    notes: list[AccountNote] = Field(default_factory=list)
    businessHistory: list[AccountHistoryEntry] = Field(default_factory=list)
    recentActivity: list[Account360Activity] = Field(default_factory=list)
    documents: list[dict] = Field(default_factory=list)
    counts: Account360Counts
    integrations: Account360IntegrationState = Field(default_factory=Account360IntegrationState)

