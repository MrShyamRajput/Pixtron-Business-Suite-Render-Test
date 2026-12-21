from dataclasses import dataclass, field
from datetime import datetime
from enum import StrEnum
from uuid import UUID, uuid4

from app.modules.subscriptions.models import SubscriptionAssignment


class CompanyStatus(StrEnum):
    INACTIVE = "inactive"
    ACTIVE = "active"
    DELETED = "deleted"


@dataclass(frozen=True, kw_only=True)
class Company:
    name: str
    email: str
    phone: str
    address: str
    country: str
    gst_number: str | None
    admin_id: UUID
    subscription: SubscriptionAssignment
    id: UUID = field(default_factory=uuid4)
    status: CompanyStatus = CompanyStatus.INACTIVE
    invitation_expires_at: datetime | None = None
    subscription_revision: UUID = field(default_factory=uuid4, repr=False)
