from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from app.modules.crm.accounts.repository import AccountRepository
from app.modules.crm.accounts.service import AccountNotFound
from app.modules.crm.contacts.repository import ContactRepository
from app.modules.crm.followups.repository import FollowUpRepository
from app.modules.crm.followups.schemas import FollowUpRecord, RelatedRecordType
from app.modules.crm.opportunities.repository import OpportunityRepository
from app.modules.crm.customer_360.schemas import (
    Account360Activity,
    Account360Counts,
    Account360Response,
)
from app.modules.crm.sales_compat import SalesReadRepository


class Customer360Service:
    """Build an account-centered snapshot from the owning modules' repository contracts."""

    def __init__(self, accounts: AccountRepository, contacts: ContactRepository,
                 opportunities: OpportunityRepository, sales: SalesReadRepository,
                 follow_ups: FollowUpRepository | None = None) -> None:
        self.accounts = accounts
        self.contacts = contacts
        self.opportunities = opportunities
        self.sales = sales
        self.follow_ups = follow_ups

    def account_view(self, account_id: UUID) -> Account360Response:
        account = self.accounts.get(account_id)
        if account is None or account.archivedAt is not None:
            raise AccountNotFound(f"Account {account_id} was not found")

        # Support both the Account's explicit association links and Contact.accountId.
        # This accommodates existing CRM records created before both sides were linked.
        linked_ids = set(self.accounts.contacts(account_id))
        contacts = [contact for contact in self.contacts.list()
                    if contact.archivedAt is None
                    and (contact.id in linked_ids or contact.accountId == account_id)]
        contacts.sort(key=lambda contact: contact.updatedAt, reverse=True)
        contact_ids = {contact.id for contact in contacts}

        # Prefer the stable account UUID, retaining name matching only for legacy
        # opportunities created before accountId was added to the contract.
        opportunities = [opportunity for opportunity in self.opportunities.list()
                         if opportunity.accountId == account_id
                         or (opportunity.accountId is None
                             and opportunity.accountName is not None
                             and opportunity.accountName.casefold() == account.name.casefold())]
        opportunities.sort(key=lambda item: item.updatedAt, reverse=True)

        quotations = [item for item in self.sales.quotations()
                      if item.accountId == account_id and item.archivedAt is None]
        quotations.sort(key=lambda item: item.updatedAt, reverse=True)
        orders = [item for item in self.sales.orders()
                  if item.accountId == account_id and item.archivedAt is None]
        orders.sort(key=lambda item: item.updatedAt, reverse=True)
        invoices = [item for item in self.sales.invoices()
                    if item.accountId == account_id and item.archivedAt is None]
        invoices.sort(key=lambda item: item.updatedAt, reverse=True)

        account_follow_ups: list[FollowUpRecord] = []
        if self.follow_ups is not None:
            account_follow_ups = [item for item in self.follow_ups.list()
                                  if item.relatedRecordType == RelatedRecordType.ACCOUNT
                                  and item.relatedRecordId == account_id]
            account_follow_ups.sort(key=lambda item: (item.date, item.time), reverse=True)

        communications = [entry for contact_id in contact_ids
                          for entry in self.contacts.communications(contact_id)]
        communications.sort(key=lambda item: (item.date, item.time, item.createdAt), reverse=True)
        account_history = self.accounts.history(account_id)
        notes = self.accounts.notes(account_id)

        activity: list[Account360Activity] = [
            Account360Activity(id=entry.id, occurredAt=entry.occurredAt, type="Account",
                               title=entry.action, description=entry.details, actorId=entry.actorId,
                               relatedEntityId=account_id, relatedEntityType="Account")
            for entry in account_history
        ]
        for contact in contacts:
            activity.extend(Account360Activity(
                id=entry.id, occurredAt=entry.occurredAt, type="Contact",
                title=entry.action, description=entry.details, actorId=entry.actorId,
                relatedEntityId=contact.id, relatedEntityType="Contact",
            ) for entry in self.contacts.history(contact.id))
        for communication in communications:
            occurred_at = datetime.combine(communication.date, communication.time,
                                           tzinfo=timezone.utc)
            activity.append(Account360Activity(
                id=communication.id, occurredAt=occurred_at, type=communication.type,
                title=communication.subject, description=communication.description,
                relatedEntityId=communication.contactId, relatedEntityType="Contact",
            ))
        for opportunity in opportunities:
            activity.extend(Account360Activity(
                id=entry.id, occurredAt=entry.occurredAt, type="Opportunity",
                title=entry.action, description=entry.details, actorId=entry.actorId,
                relatedEntityId=opportunity.id, relatedEntityType="Opportunity",
            ) for entry in self.opportunities.history(opportunity.id))
        if self.follow_ups is not None:
            for follow_up in account_follow_ups:
                activity.extend(Account360Activity(
                    id=entry.id, occurredAt=entry.occurredAt, type="Follow-up",
                    title=entry.action, description=entry.details, actorId=entry.actorId,
                    relatedEntityId=follow_up.id, relatedEntityType="Follow-up",
                ) for entry in self.follow_ups.history(follow_up.id))
        for entity_type, records, title_field in (
            ("quotation", quotations, "quotationNumber"),
            ("sales_order", orders, "orderNumber"),
            ("invoice", invoices, "invoiceNumber"),
        ):
            for record in records:
                document_number = getattr(record, title_field, entity_type.replace("_", " ").title())
                activity.extend(Account360Activity(
                    id=entry.id, occurredAt=entry.occurredAt, type=entity_type.replace("_", " ").title(),
                    title=entry.action, description=f"{document_number}: {entry.details}",
                    actorId=entry.actorId, relatedEntityId=record.id,
                    relatedEntityType=entity_type,
                ) for entry in self.sales.history(entity_type, record.id))
        activity.sort(key=lambda entry: entry.occurredAt, reverse=True)

        return Account360Response(
            account=account,
            contacts=contacts,
            opportunities=opportunities,
            quotations=quotations,
            salesOrders=orders,
            invoices=invoices,
            communications=communications,
            followUps=account_follow_ups,
            notes=notes,
            businessHistory=account_history,
            recentActivity=activity[:20],
            documents=[],
            counts=Account360Counts(
                contacts=len(contacts), activities=len(activity), documents=0,
                quotations=len(quotations), opportunities=len(opportunities),
                salesOrders=len(orders), invoices=len(invoices),
            ),
        )
