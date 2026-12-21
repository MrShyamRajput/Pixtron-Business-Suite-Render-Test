from __future__ import annotations

from datetime import datetime
import threading
from typing import Protocol
from uuid import UUID

from app.modules.crm.contacts.schemas import ContactHistoryEntry, ContactRecord, CommunicationRecord
from app.modules.crm.common import DuplicateRecordError, record_signature


class ContactRepository(Protocol):
    def get(self, contact_id: UUID) -> ContactRecord | None: ...
    def list(self) -> list[ContactRecord]: ...
    def add(self, contact: ContactRecord) -> ContactRecord: ...
    def add_many_unique(self, contacts: list[ContactRecord]) -> list[ContactRecord]: ...
    def save(self, contact: ContactRecord) -> ContactRecord: ...
    def archive(self, contact_id: UUID, archived_at: datetime) -> bool: ...
    def add_note_history(self, entry: ContactHistoryEntry) -> None: ...
    def history(self, contact_id: UUID) -> list[ContactHistoryEntry]: ...
    def add_communication(self, communication: CommunicationRecord) -> None: ...
    def save_communication(self, communication: CommunicationRecord) -> None: ...
    def delete_communication(self, contact_id: UUID, communication_id: UUID) -> bool: ...
    def communications(self, contact_id: UUID) -> list[CommunicationRecord]: ...


class InMemoryContactRepository:
    """Empty per-tenant process-local Contact storage, replaceable through dependency injection."""

    def __init__(self) -> None:
        self._contacts: dict[UUID, ContactRecord] = {}
        self._history: dict[UUID, list[ContactHistoryEntry]] = {}
        self._communications: dict[UUID, list[CommunicationRecord]] = {}
        self._lock = threading.RLock()

    def get(self, contact_id: UUID) -> ContactRecord | None:
        return self._contacts.get(contact_id)

    def list(self) -> list[ContactRecord]:
        return list(self._contacts.values())

    def add(self, contact: ContactRecord) -> ContactRecord:
        return self.add_many_unique([contact])[0]

    def add_many_unique(self, contacts: list[ContactRecord]) -> list[ContactRecord]:
        with self._lock:
            signatures = [record_signature(contact) for contact in contacts]
            existing = {record_signature(item) for item in self._contacts.values() if item.archivedAt is None}
            if len(set(signatures)) != len(signatures) or any(item in existing for item in signatures):
                raise DuplicateRecordError("An identical contact already exists")
            self._contacts.update({contact.id: contact for contact in contacts})
            return contacts

    def save(self, contact: ContactRecord) -> ContactRecord:
        self._contacts[contact.id] = contact
        return contact

    def archive(self, contact_id: UUID, archived_at: datetime) -> bool:
        contact = self._contacts.get(contact_id)
        if contact is None or contact.archivedAt is not None:
            return False
        self._contacts[contact_id] = contact.model_copy(
            update={"archivedAt": archived_at, "updatedAt": archived_at}
        )
        return True

    def add_note_history(self, entry: ContactHistoryEntry) -> None:
        self._history.setdefault(entry.contactId, []).append(entry)

    def history(self, contact_id: UUID) -> list[ContactHistoryEntry]:
        return sorted(self._history.get(contact_id, []), key=lambda entry: entry.occurredAt)

    def add_communication(self, communication: CommunicationRecord) -> None:
        self._communications.setdefault(communication.contactId, []).append(communication)

    def save_communication(self, communication: CommunicationRecord) -> None:
        rows = self._communications.setdefault(communication.contactId, [])
        for index, current in enumerate(rows):
            if current.id == communication.id:
                rows[index] = communication
                return

    def delete_communication(self, contact_id: UUID, communication_id: UUID) -> bool:
        rows = self._communications.get(contact_id, [])
        for index, current in enumerate(rows):
            if current.id == communication_id:
                rows.pop(index)
                return True
        return False

    def communications(self, contact_id: UUID) -> list[CommunicationRecord]:
        return sorted(self._communications.get(contact_id, []),
                      key=lambda item: (item.date, item.time, item.createdAt))
