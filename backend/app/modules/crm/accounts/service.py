from __future__ import annotations

from uuid import UUID

from app.modules.crm.accounts.repository import AccountRepository
from app.modules.crm.accounts.schemas import (
    AccountEmail,
    AccountContactLinks,
    AccountCreate,
    AccountHistoryEntry,
    AccountNote,
    AccountRecord,
    AccountType,
    AccountUpdate,
    utc_now,
)
from app.modules.crm.contacts.repository import ContactRepository
from app.modules.crm.common import DuplicateRecordError


class AccountNotFound(Exception):
    pass


class AccountService:
    def __init__(self, repository: AccountRepository, actor_id: UUID | None = None,
                 contacts: ContactRepository | None = None) -> None:
        self.repository = repository
        self.actor_id = actor_id
        self.contact_repository = contacts

    def _require(self, account_id: UUID) -> AccountRecord:
        account = self.repository.get(account_id)
        if account is None or account.archivedAt is not None:
            raise AccountNotFound(f"Account {account_id} was not found")
        return account

    def _record(self, account_id: UUID, action: str, details: str) -> None:
        self.repository.add_history(AccountHistoryEntry(accountId=account_id, actorId=self.actor_id,
                                                         action=action, details=details))

    def list(
        self,
        *,
        search: str | None = None,
        account_type: AccountType | None = None,
        industry: str | None = None,
        country: str | None = None,
        sort_by: str = "createdAt",
        sort_order: str = "desc",
        page: int = 1,
        limit: int = 10,
    ) -> tuple[list[AccountRecord], int]:
        accounts = [account for account in self.repository.list() if account.archivedAt is None]
        if search:
            term = search.casefold()
            accounts = [account for account in accounts if any(term in str(value or "").casefold() for value in (
                account.name, account.industry, account.email, account.phone, account.country,
                account.website, account.gstin, account.assignedTo,
                *(entry.email for entry in account.emails),
            ))]
        if account_type:
            accounts = [account for account in accounts if account.type == account_type]
        if industry:
            accounts = [account for account in accounts if (account.industry or "").casefold() == industry.casefold()]
        if country:
            accounts = [account for account in accounts if (account.country or "").casefold() == country.casefold()]

        allowed_sort = {"name", "type", "industry", "email", "phone", "country", "annualRevenue",
                        "createdAt", "updatedAt"}
        if sort_by not in allowed_sort:
            raise ValueError(f"Unsupported sortBy value: {sort_by}")
        accounts.sort(key=lambda account: (getattr(account, sort_by) is not None,
                                           getattr(account, sort_by) if getattr(account, sort_by) is not None else ""),
                      reverse=sort_order == "desc")
        total = len(accounts)
        start = (page - 1) * limit
        return accounts[start:start + limit], total

    def get(self, account_id: UUID) -> AccountRecord:
        return self._require(account_id)

    def create(self, data: AccountCreate) -> AccountRecord:
        return self.create_many([data])[0]

    def create_many(self, data: list[AccountCreate]) -> list[AccountRecord]:
        now = utc_now()
        accounts = [AccountRecord(**item.model_dump(), createdAt=now, updatedAt=now) for item in data]
        created = self.repository.add_many_unique(accounts)
        for account in created:
            self._record(account.id, "created", "Account created")
        return created

    def update(self, account_id: UUID, data: AccountUpdate) -> AccountRecord:
        current = self._require(account_id)
        values = current.model_dump()
        patch = data.model_dump(exclude_unset=True)
        if "emails" in patch:
            patch["email"] = next((entry["email"] for entry in patch["emails"] if entry["primary"]), None)
        if "email" in patch and "emails" not in patch:
            updated_email = patch["email"]
            email_entries = [entry.model_copy(update={"primary": False}) for entry in current.emails]
            if updated_email:
                matching = next((index for index, entry in enumerate(email_entries)
                                 if entry.email == updated_email), None)
                if matching is None:
                    email_entries.append(AccountEmail(email=updated_email, primary=True))
                else:
                    email_entries[matching] = email_entries[matching].model_copy(update={"primary": True})
            patch["emails"] = email_entries
        values.update(patch)
        values.update(id=current.id, createdAt=current.createdAt, updatedAt=utc_now())
        updated = AccountRecord.model_validate(values)
        self.repository.save(updated)
        self._record(account_id, "updated", "Account details updated")
        return updated

    def update_type(self, account_id: UUID, account_type: AccountType) -> AccountRecord:
        account = self._require(account_id)
        updated = account.model_copy(update={"type": account_type, "updatedAt": utc_now()})
        self.repository.save(updated)
        self._record(account_id, "type_changed", f"Account type changed to {account_type.value}")
        return updated

    def delete_many(self, ids: list[UUID]) -> tuple[list[UUID], list[UUID]]:
        archived, missing = [], []
        for account_id in ids:
            archived_ok = self.repository.archive(account_id, utc_now())
            if archived_ok:
                archived.append(account_id)
                self._record(account_id, "archived", "Account archived")
            else:
                missing.append(account_id)
        return archived, missing

    def add_note(self, account_id: UUID, text: str) -> AccountNote:
        self._require(account_id)
        note = AccountNote(text=text.strip())
        self.repository.add_note(account_id, note)
        self._record(account_id, "note_added", "Account note added")
        return note

    def link_contacts(self, account_id: UUID, contact_ids: list[UUID]) -> AccountContactLinks:
        self._require(account_id)
        contact_records = []
        if self.contact_repository is not None:
            for contact_id in contact_ids:
                contact = self.contact_repository.get(contact_id)
                # Keep the existing link-reference contract: Account links may be
                # recorded before Contacts are available in this local process.
                if contact is not None and contact.archivedAt is None:
                    contact_records.append(contact)
        before = set(self.repository.contacts(account_id))
        # Account is the owning side of this UI operation. Keep Contact.accountId
        # and the account's contact list aligned for Account 360 reads.
        if self.contact_repository is not None:
            for contact in contact_records:
                for other in self.repository.list():
                    if other.id != account_id and contact.id in self.repository.contacts(other.id):
                        self.repository.unlink_contact(other.id, contact.id)
                if contact.accountId and contact.accountId != account_id:
                    self.repository.unlink_contact(contact.accountId, contact.id)
                self.contact_repository.save(contact.model_copy(update={"accountId": account_id,
                                                                         "updatedAt": utc_now()}))
        linked = self.repository.link_contacts(account_id, contact_ids)
        added = [contact_id for contact_id in linked if contact_id not in before]
        if added:
            self._record(account_id, "contacts_linked", f"Linked {len(added)} contact reference(s)")
        return AccountContactLinks(accountId=account_id, contactIds=linked)

    def unlink_contact(self, account_id: UUID, contact_id: UUID) -> None:
        self._require(account_id)
        if not self.repository.unlink_contact(account_id, contact_id):
            raise AccountNotFound(f"Contact link {contact_id} was not found")
        if self.contact_repository is not None:
            contact = self.contact_repository.get(contact_id)
            if contact is not None and contact.accountId == account_id:
                self.contact_repository.save(contact.model_copy(update={"accountId": None,
                                                                         "updatedAt": utc_now()}))
        self._record(account_id, "contact_unlinked", f"Unlinked contact reference {contact_id}")

    def contacts(self, account_id: UUID) -> AccountContactLinks:
        self._require(account_id)
        return AccountContactLinks(accountId=account_id, contactIds=self.repository.contacts(account_id))

    def history(self, account_id: UUID) -> list[AccountHistoryEntry]:
        self._require(account_id)
        return self.repository.history(account_id)
