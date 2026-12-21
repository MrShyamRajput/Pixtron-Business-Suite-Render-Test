from datetime import datetime
from typing import Protocol
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class SalesSnapshot(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: UUID
    accountId: UUID | None = None
    archivedAt: datetime | None = None
    updatedAt: datetime


class QuotationRecord(SalesSnapshot):
    quotationNumber: str | None = None


class SalesOrderRecord(SalesSnapshot):
    orderNumber: str | None = None


class InvoiceRecord(SalesSnapshot):
    invoiceNumber: str | None = None


class SalesReadRepository(Protocol):
    def quotations(self) -> list[QuotationRecord]: ...
    def orders(self) -> list[SalesOrderRecord]: ...
    def invoices(self) -> list[InvoiceRecord]: ...
    def history(self, entity_type: str, entity_id: UUID) -> list[object]: ...


class UnavailableSalesReadRepository:
    def quotations(self): return []
    def orders(self): return []
    def invoices(self): return []
    def history(self, entity_type, entity_id): return []


def get_sales_read_repository() -> SalesReadRepository:
    return UnavailableSalesReadRepository()
