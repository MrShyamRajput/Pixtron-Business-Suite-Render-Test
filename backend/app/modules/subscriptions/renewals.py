from dataclasses import replace
from datetime import UTC, date, datetime
from uuid import UUID

from app.modules.subscriptions.models import RenewalRequest, SubscriptionAssignment
from app.modules.subscriptions.repositories import InMemoryRenewalRepository, RenewalConflict
from app.modules.tenants.models import CompanyStatus
from app.modules.tenants.services import CompanyService


class RenewalService:
    def __init__(self, requests: InMemoryRenewalRepository, companies: CompanyService):
        self.requests = requests
        self.companies = companies

    def submit(self, tenant_id: UUID, actor_id: UUID) -> RenewalRequest:
        company = self.companies.get(tenant_id)
        if company.status != CompanyStatus.ACTIVE:
            raise RenewalConflict("Company is not active")
        return self.requests.create(RenewalRequest(
            tenant_id=tenant_id, assignment=company.subscription,
            assignment_revision=company.subscription_revision, requested_by=actor_id,
        ))

    def approve(self, request_id: UUID, actor_id: UUID, start: date, expiry: date) -> RenewalRequest:
        def approve_pending(request: RenewalRequest) -> RenewalRequest:
            company = self.companies.get(request.tenant_id)
            if company.status != CompanyStatus.ACTIVE or company.subscription_revision != request.assignment_revision:
                raise RenewalConflict("Company assignment or status changed after renewal submission")
            today = datetime.now(UTC).date()
            previous = request.assignment
            expired = previous.expiry_date < today
            if expired:
                if start <= previous.expiry_date or expiry < today:
                    raise ValueError("New validity must follow the expired assignment and end today or later")
            elif start != previous.start_date or expiry <= previous.expiry_date:
                raise ValueError("Keep the original start date and extend the expiry date")

            assignment = SubscriptionAssignment(plan_id=previous.plan_id, start_date=start, expiry_date=expiry)
            decision = replace(request, status="approved", decided_by=actor_id,
                               decided_at=datetime.now(UTC), approved_assignment=assignment)
            self.companies.assign(
                request.tenant_id, assignment, expected_revision=request.assignment_revision,
                revoke_expired_sessions=expired,
            )
            return decision

        return self.requests.decide(request_id, approve_pending)

    def reject(self, request_id: UUID, actor_id: UUID) -> RenewalRequest:
        return self.requests.decide(request_id, lambda request: replace(
            request, status="rejected", decided_by=actor_id, decided_at=datetime.now(UTC),
        ))
