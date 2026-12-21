from dataclasses import dataclass, replace
from collections.abc import Callable
from uuid import UUID, uuid4

from fastapi import HTTPException

from app.modules.auth.action_tokens import ActionToken, InMemoryActionTokenRepository
from app.modules.auth.enums import UserRole
from app.modules.auth.rate_limits import InMemoryRateLimits
from app.modules.auth.repositories import UserRepository
from app.modules.hr.directory import employee_is_eligible
from app.modules.hr.repository import HRRepository
from app.shared.email_service import EmailService


@dataclass(frozen=True)
class Mailbox:
    revision: UUID
    pending_email: str | None = None
    verified_email: str | None = None


class MailboxVerification:
    """Coordinates mailbox proofs under the host authentication lock."""

    def __init__(
        self, repository: HRRepository, users: UserRepository,
        tokens: InMemoryActionTokenRepository, limits: InMemoryRateLimits,
        email: EmailService, confirmation_path: str,
    ):
        self.repository = repository
        self.users = users
        self.tokens = tokens
        self.limits = limits
        self.email = email
        self.confirmation_path = confirmation_path
        self._mailboxes: dict[tuple[UUID, UUID], Mailbox] = {}

    def verified_email(self, tenant_id: UUID, employee_id: UUID) -> str | None:
        record = self._mailboxes.get((tenant_id, employee_id))
        return record.verified_email if record else None

    def is_protected(self, tenant_id: UUID, employee_id: UUID) -> bool:
        user = self.users.get_by_employee(tenant_id, employee_id)
        return user is not None and bool(user.role_codes & {UserRole.COMPANY_ADMIN, UserRole.SUPER_ADMIN})

    def _expected_email(self, tenant_id: UUID, employee_id: UUID) -> str | None:
        repository = self.repository.find_tenant(tenant_id)
        employee = repository.get_employee(employee_id) if repository else None
        if employee is None or not employee_is_eligible(employee) or self.is_protected(tenant_id, employee_id):
            return None
        user = self.users.get_by_employee(tenant_id, employee_id)
        return user.email if user else employee.email.strip().lower()

    def send(self, tenant_id: UUID, employee_id: UUID) -> None:
        address = self._expected_email(tenant_id, employee_id)
        if address is None:
            raise HTTPException(403, "Employee mailbox verification is not permitted")
        key = tenant_id, employee_id
        if not self.limits.take(("hr.mailbox.send", key), 3, 15):
            raise HTTPException(429, "Too many requests")

        record = Mailbox(uuid4(), pending_email=address, verified_email=self.verified_email(*key))
        self._mailboxes[key] = record
        token = self.tokens.issue(employee_id, tenant_id, "employee_mailbox", 24 * 60, revision=record.revision)
        try:
            self.email.send(
                address, "Pixtron Employee Mailbox Verification",
                f"Mailbox verification link: {self.email.setup_link(token)}\n"
                f"Use the token from the link in the request body for POST {self.confirmation_path}.",
            )
        except Exception:
            self.invalidate_pending(*key)
            raise

    def confirm(
        self, raw_token: str, peer: str | None, tenant_eligible: Callable[[UUID], bool],
    ) -> tuple[UUID, UUID]:
        if not self.limits.take(("hr.mailbox.confirm", peer), 5, 15):
            raise HTTPException(429, "Too many requests")

        def eligible(token: ActionToken) -> bool:
            tenant_id, employee_id = token.tenant_id, token.user_id
            if tenant_id is None or not tenant_eligible(tenant_id):
                return False
            record = self._mailboxes.get((tenant_id, employee_id))
            return (
                record is not None and record.revision == token.revision
                and record.pending_email is not None
                and record.pending_email == self._expected_email(tenant_id, employee_id)
            )

        token = self.tokens.consume(raw_token, "employee_mailbox", eligible=eligible)
        if token is None or token.tenant_id is None:
            raise HTTPException(400, "Invalid or expired verification token")
        key = token.tenant_id, token.user_id
        record = self._mailboxes[key]
        self._mailboxes[key] = replace(record, pending_email=None, verified_email=record.pending_email)
        return key

    def invalidate_pending(self, tenant_id: UUID, employee_id: UUID) -> None:
        key = tenant_id, employee_id
        record = self._mailboxes.get(key)
        if record is not None:
            self._mailboxes[key] = replace(record, pending_email=None)
        self.tokens.revoke_employee_mailbox(*key)

    def clear(self, tenant_id: UUID, employee_id: UUID) -> None:
        self._mailboxes.pop((tenant_id, employee_id), None)
        self.tokens.revoke_employee_mailbox(tenant_id, employee_id)

    def contact_changed(self, tenant_id: UUID, employee_id: UUID) -> None:
        if self.users.get_by_employee(tenant_id, employee_id) is None:
            self.clear(tenant_id, employee_id)

