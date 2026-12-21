from dataclasses import replace
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from app.modules.auth.action_tokens import InMemoryActionTokenRepository
from app.modules.auth.invitations import send_setup_invitation
from app.modules.auth.enums import UserRole, UserStatus
from app.modules.auth.models import User
from app.modules.auth.mfa_challenges import InMemoryMFAChallengeRepository
from app.modules.auth.session_repository import SessionRepository
from app.modules.auth.repositories import UserRepository
from app.modules.subscriptions.models import SubscriptionAssignment
from app.modules.subscriptions.repositories import RenewalConflict
from app.modules.subscriptions.services import SubscriptionService
from app.modules.tenants.models import Company, CompanyStatus
from app.modules.tenants.logos import CompanyLogo, LogoStorage, normalize_logo
from app.modules.tenants.repositories import CompanyRepository
from app.shared.email_service import EmailService


class CompanyService:
    def __init__(
        self,
        companies: CompanyRepository,
        users: UserRepository,
        subscriptions: SubscriptionService,
        tokens: InMemoryActionTokenRepository,
        email: EmailService,
        setup_path: str,
        invitation_hours: int,
        sessions: SessionRepository,
        challenges: InMemoryMFAChallengeRepository,
        logos: LogoStorage,
    ):
        self.companies = companies
        self.users = users
        self.subscriptions = subscriptions
        self.tokens = tokens
        self.email = email
        self.setup_path = setup_path
        self.invitation_hours = invitation_hours
        self.sessions = sessions
        self.challenges = challenges
        self.logos = logos

    def register(self, profile: dict, admin: dict, subscription: SubscriptionAssignment) -> Company:
        self.subscriptions.validate_assignment(subscription)
        company_id = uuid4()
        user = User(**admin, role=UserRole.COMPANY_ADMIN, tenant_id=company_id)
        company = Company(
            **profile, id=company_id, admin_id=user.id, subscription=subscription,
        )
        return self.companies.register(company, lambda: self.users.create(user))

    def list(self, search: str | None, status: CompanyStatus | None, plan_id: UUID | None):
        term = search.strip().casefold() if search else ""
        return [
            company for company in self.companies.list()
            if (status is None or company.status == status)
            and (plan_id is None or company.subscription.plan_id == plan_id)
            and (term in company.name.casefold() or term in company.email.casefold())
        ]

    def get(self, company_id: UUID) -> Company:
        company = self.companies.get(company_id)
        if company is None:
            raise LookupError("Company not found")
        return company

    def is_active(self, company_id: UUID | None) -> bool:
        if company_id is None:
            return True
        company = self.companies.get(company_id)
        return company is not None and company.status == CompanyStatus.ACTIVE

    def is_subscription_expired(self, company_id: UUID | None) -> bool:
        company = self.companies.get(company_id) if company_id is not None else None
        return (
            company is not None and company.status == CompanyStatus.ACTIVE
            and company.subscription.expiry_date < datetime.now(UTC).date()
        )

    def allows_access(self, company_id: UUID | None) -> bool:
        if company_id is None:
            return True
        company = self.companies.get(company_id)
        return (
            company is not None
            and company.status == CompanyStatus.ACTIVE
            and company.subscription.includes(datetime.now(UTC).date())
        )

    def get_logo(self, company_id: UUID) -> CompanyLogo:
        self._require_active_company_for_logo(company_id)
        logo = self.logos.get(company_id)
        if logo is None:
            raise LookupError("Company logo not found")
        return logo

    def replace_logo(self, company_id: UUID, data: bytes, media_type: str) -> None:
        self._require_active_company_for_logo(company_id)
        self.logos.replace(company_id, normalize_logo(data, media_type))

    def remove_logo(self, company_id: UUID) -> None:
        self._require_active_company_for_logo(company_id)
        if not self.logos.remove(company_id):
            raise LookupError("Company logo not found")

    def _require_active_company_for_logo(self, company_id: UUID) -> None:
        if not self.is_active(company_id):
            raise LookupError("Company logo not found")

    def update_profile(self, company_id: UUID, fields: dict) -> Company:
        return self._update(company_id, lambda company: replace(company, **fields))

    def assign(
        self, company_id: UUID, subscription: SubscriptionAssignment, *,
        expected_revision: UUID | None = None, revoke_expired_sessions: bool = False,
    ) -> Company:
        self.subscriptions.validate_assignment(subscription)

        def assign_company(company: Company) -> Company:
            if expected_revision is not None and (
                company.subscription_revision != expected_revision or company.status != CompanyStatus.ACTIVE
            ):
                raise RenewalConflict("Company assignment or status changed after renewal submission")
            updated = replace(company, subscription=subscription, subscription_revision=uuid4())
            if revoke_expired_sessions:
                self.sessions.revoke_tenant(company_id, "subscription_renewed")
                self.challenges.invalidate_for_tenant(company_id)
            return updated

        return self._update(company_id, assign_company)

    def activate(self, company_id: UUID) -> Company:
        def activate(company: Company) -> Company:
            active = replace(company, status=CompanyStatus.ACTIVE)
            if active.invitation_expires_at is None:
                return self._send_invitation(active)
            return active

        return self._update(company_id, activate)

    def deactivate(self, company_id: UUID) -> Company:
        return self._end_access(company_id, CompanyStatus.INACTIVE, "company_deactivated")

    def delete(self, company_id: UUID) -> Company:
        return self._end_access(company_id, CompanyStatus.DELETED, "company_deleted")

    def _end_access(self, company_id: UUID, status: CompanyStatus, reason: str) -> Company:
        def end_access(company: Company) -> Company:
            updated = replace(company, status=status, subscription_revision=uuid4())
            self.sessions.revoke_tenant(company.id, reason)
            self.challenges.invalidate_for_tenant(company.id)
            return updated

        return self._update(company_id, end_access)

    def resend_invitation(self, company_id: UUID) -> Company:
        def resend(company: Company) -> Company:
            if (
                company.invitation_expires_at is None
                or datetime.now(UTC) < company.invitation_expires_at
            ):
                raise ValueError("An expired invitation is required")
            return self._send_invitation(company)

        return self._update(company_id, resend)

    def can_resend_invitation(self, company: Company) -> bool:
        if company.status == CompanyStatus.DELETED or company.invitation_expires_at is None:
            return False
        admin = self.users.get_by_id(company.admin_id, company.id)
        return (
            admin is not None
            and admin.status == UserStatus.INVITED
            and datetime.now(UTC) >= company.invitation_expires_at
        )

    def _send_invitation(self, company: Company) -> Company:
        admin = self.users.get_by_id(company.admin_id, company.id)
        if admin is None or admin.status != UserStatus.INVITED:
            raise ValueError("Company Admin is not awaiting an invitation")

        send_setup_invitation(
            admin, self.tokens, self.email, self.setup_path, self.invitation_hours,
            "Pixtron Company Admin Setup",
        )
        return replace(
            company, invitation_expires_at=datetime.now(UTC) + timedelta(hours=self.invitation_hours),
        )

    def _update(self, company_id, change) -> Company:
        def update(company: Company) -> Company:
            if company.status == CompanyStatus.DELETED:
                raise LookupError("Company not found")
            return change(company)

        return self.companies.update(company_id, update)
