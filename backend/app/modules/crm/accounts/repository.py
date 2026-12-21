from __future__ import annotations

from datetime import datetime
import threading
from typing import Protocol
from uuid import UUID

from app.modules.crm.accounts.schemas import AccountHistoryEntry, AccountNote, AccountRecord
from app.modules.crm.common import DuplicateRecordError, record_signature


class AccountRepository(Protocol):
    def get(self, account_id: UUID) -> AccountRecord | None: ...
    def list(self) -> list[AccountRecord]: ...
    def add(self, account: AccountRecord) -> AccountRecord: ...
    def add_many_unique(self, accounts: list[AccountRecord]) -> list[AccountRecord]: ...
    def save(self, account: AccountRecord) -> AccountRecord: ...
    def archive(self, account_id: UUID, archived_at: datetime) -> bool: ...
    def add_history(self, entry: AccountHistoryEntry) -> None: ...
    def history(self, account_id: UUID) -> list[AccountHistoryEntry]: ...
    def add_note(self, account_id: UUID, note: AccountNote) -> None: ...
    def notes(self, account_id: UUID) -> list[AccountNote]: ...
    def link_contacts(self, account_id: UUID, contact_ids: list[UUID]) -> list[UUID]: ...
    def unlink_contact(self, account_id: UUID, contact_id: UUID) -> bool: ...
    def contacts(self, account_id: UUID) -> list[UUID]: ...


class InMemoryAccountRepository:
    """Empty, process-local Account storage scoped to one tenant repository."""

    def __init__(self) -> None:
        self._accounts: dict[UUID, AccountRecord] = {}
        self._history: dict[UUID, list[AccountHistoryEntry]] = {}
        self._notes: dict[UUID, list[AccountNote]] = {}
        self._contacts: dict[UUID, list[UUID]] = {}
        self._lock = threading.RLock()

    def get(self, account_id: UUID) -> AccountRecord | None:
        return self._accounts.get(account_id)

    def list(self) -> list[AccountRecord]:
        return list(self._accounts.values())

    def add(self, account: AccountRecord) -> AccountRecord:
        return self.add_many_unique([account])[0]

    def add_many_unique(self, accounts: list[AccountRecord]) -> list[AccountRecord]:
        with self._lock:
            signatures = [record_signature(account) for account in accounts]
            existing = {record_signature(item) for item in self._accounts.values() if item.archivedAt is None}
            if len(set(signatures)) != len(signatures) or any(item in existing for item in signatures):
                raise DuplicateRecordError("An identical account already exists")
            self._accounts.update({account.id: account for account in accounts})
            return accounts

    def save(self, account: AccountRecord) -> AccountRecord:
        self._accounts[account.id] = account
        return account

    def archive(self, account_id: UUID, archived_at: datetime) -> bool:
        account = self._accounts.get(account_id)
        if account is None or account.archivedAt is not None:
            return False
        self._accounts[account_id] = account.model_copy(update={"archivedAt": archived_at,
                                                                 "updatedAt": archived_at})
        return True

    def add_history(self, entry: AccountHistoryEntry) -> None:
        self._history.setdefault(entry.accountId, []).append(entry)

    def history(self, account_id: UUID) -> list[AccountHistoryEntry]:
        return sorted(self._history.get(account_id, []), key=lambda item: item.occurredAt)

    def add_note(self, account_id: UUID, note: AccountNote) -> None:
        self._notes.setdefault(account_id, []).append(note)

    def notes(self, account_id: UUID) -> list[AccountNote]:
        return list(self._notes.get(account_id, []))

    def link_contacts(self, account_id: UUID, contact_ids: list[UUID]) -> list[UUID]:
        links = self._contacts.setdefault(account_id, [])
        for contact_id in contact_ids:
            if contact_id not in links:
                links.append(contact_id)
        return list(links)

    def unlink_contact(self, account_id: UUID, contact_id: UUID) -> bool:
        links = self._contacts.get(account_id, [])
        if contact_id not in links:
            return False
        links.remove(contact_id)
        return True

    def contacts(self, account_id: UUID) -> list[UUID]:
        return list(self._contacts.get(account_id, []))
