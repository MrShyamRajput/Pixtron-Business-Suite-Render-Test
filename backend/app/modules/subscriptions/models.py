from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from typing import Literal
from decimal import Decimal
from uuid import UUID, uuid4


@dataclass(frozen=True, kw_only=True)
class CatalogModule:
    code: str
    name: str
    id: UUID = field(default_factory=uuid4)


@dataclass(frozen=True, kw_only=True)
class SubscriptionPlan:
    name: str
    id: UUID = field(default_factory=uuid4)
    price: Decimal | None = None
    billing_cycle: str | None = None
    module_ids: tuple[UUID, ...] = ()


@dataclass(frozen=True, kw_only=True)
class SubscriptionAssignment:
    plan_id: UUID
    start_date: date
    expiry_date: date

    def __post_init__(self):
        if self.expiry_date < self.start_date:
            raise ValueError("Subscription expiry must be on or after its start date")

    def includes(self, day: date) -> bool:
        return self.start_date <= day <= self.expiry_date


RenewalStatus = Literal["pending", "approved", "rejected"]


@dataclass(frozen=True, kw_only=True)
class RenewalRequest:
    tenant_id: UUID
    requested_by: UUID
    assignment: SubscriptionAssignment
    assignment_revision: UUID = field(repr=False)
    id: UUID = field(default_factory=uuid4)
    requested_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    status: RenewalStatus = "pending"
    decided_by: UUID | None = None
    decided_at: datetime | None = None
    approved_assignment: SubscriptionAssignment | None = None
