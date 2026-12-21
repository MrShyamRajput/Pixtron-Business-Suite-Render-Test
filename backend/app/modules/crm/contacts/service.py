from __future__ import annotations

from datetime import date
from uuid import UUID

from app.modules.crm.contacts.repository import ContactRepository
from app.modules.crm.contacts.schemas import (
    ContactCreate,
    ContactHistoryEntry,
    ContactNote,
    ContactRecord,
    ContactUpdate,
    CommunicationCreate,
    CommunicationRecord,
    CommunicationUpdate,
    utc_now,
)
from app.modules.crm.common import DuplicateRecordError


class ContactNotFound(Exception):
    pass


class ContactService:
    def __init__(self, repository: ContactRepository, actor_id: UUID | None = None) -> None:
        self.repository = repository
        self.actor_id = actor_id

    def _require(self, contact_id: UUID) -> ContactRecord:
        contact = self.repository.get(contact_id)
        if contact is None or contact.archivedAt is not None:
            raise ContactNotFound(f"Contact {contact_id} was not found")
        return contact

    def _record(self, contact_id: UUID, action: str, details: str) -> None:
        self.repository.add_note_history(ContactHistoryEntry(contactId=contact_id, actorId=self.actor_id,
                                                              action=action, details=details))

    def list(
        self,
        *,
        search: str | None = None,
        country: str | None = None,
        account: str | None = None,
        designation: str | None = None,
        created_at: date | None = None,
        updated_at: date | None = None,
        sort_by: str = "createdAt",
        sort_order: str = "desc",
        page: int = 1,
        limit: int = 10,
    ) -> tuple[list[ContactRecord], int]:
        contacts = [item for item in self.repository.list() if item.archivedAt is None]
        if search:
            term = search.casefold()
            contacts = [contact for contact in contacts if any(term in str(value or "").casefold() for value in (
                f"{contact.firstName} {contact.lastName}", contact.firstName, contact.lastName,
                contact.mobile, contact.department, contact.accountId, contact.leadSource,
                *(email.email for email in contact.emails),
            ))]
        for field, value in (("country", country), ("account", account), ("designation", designation)):
            if value:
                if field == "country":
                    contacts = [contact for contact in contacts
                                if contact.primaryAddress is not None
                                and (contact.primaryAddress.country or "").casefold() == value.casefold()]
                elif field == "account":
                    contacts = [contact for contact in contacts
                                if str(contact.accountId or "").casefold() == value.casefold()]
                else:
                    contacts = [contact for contact in contacts
                                if (contact.department or "").casefold() == value.casefold()]
        if created_at:
            contacts = [contact for contact in contacts if contact.createdAt.date() == created_at]
        if updated_at:
            contacts = [contact for contact in contacts if contact.updatedAt.date() == updated_at]

        allowed_sort = {"firstName", "lastName", "fullName", "department", "email", "mobile",
                        "country", "account", "accountId", "leadSource", "createdAt", "updatedAt"}
        if sort_by not in allowed_sort:
            raise ValueError(f"Unsupported sortBy value: {sort_by}")
        def sort_value(contact: ContactRecord):
            if sort_by == "fullName":
                value = f"{contact.firstName} {contact.lastName}".casefold()
            elif sort_by == "email":
                value = next((entry.email for entry in contact.emails if entry.primary),
                             contact.emails[0].email if contact.emails else None)
            elif sort_by == "country":
                value = contact.primaryAddress.country if contact.primaryAddress else None
            elif sort_by == "account":
                value = str(contact.accountId) if contact.accountId else None
            else:
                value = getattr(contact, sort_by)
            return value is not None, value if value is not None else ""

        contacts.sort(key=sort_value,
                      reverse=sort_order == "desc")
        total = len(contacts)
        start = (page - 1) * limit
        return contacts[start:start + limit], total

    def get(self, contact_id: UUID) -> ContactRecord:
        return self._require(contact_id)

    def create(self, data: ContactCreate) -> ContactRecord:
        return self.create_many([data])[0]

    def create_many(self, data: list[ContactCreate]) -> list[ContactRecord]:
        now = utc_now()
        contacts = [ContactRecord(**item.model_dump(), createdAt=now, updatedAt=now) for item in data]
        created = self.repository.add_many_unique(contacts)
        for contact in created:
            self._record(contact.id, "created", "Contact created")
        return created

    def update(self, contact_id: UUID, data: ContactUpdate) -> ContactRecord:
        current = self._require(contact_id)
        values = current.model_dump()
        values.update(data.model_dump(exclude_unset=True))
        values.update(id=current.id, createdAt=current.createdAt, updatedAt=utc_now(),
                      noteEntries=current.noteEntries)
        updated = ContactRecord.model_validate(values)
        self.repository.save(updated)
        self._record(contact_id, "updated", "Contact details updated")
        return updated

    def delete_many(self, ids: list[UUID]) -> tuple[list[UUID], list[UUID]]:
        deleted, missing = [], []
        for contact_id in ids:
            archived = self.repository.archive(contact_id, utc_now())
            (deleted if archived else missing).append(contact_id)
            if archived:
                self._record(contact_id, "archived", "Contact archived")
        return deleted, missing

    def add_note(self, contact_id: UUID, text: str) -> ContactRecord:
        contact = self._require(contact_id)
        note = ContactNote(text=text.strip())
        updated = contact.model_copy(update={"noteEntries": [*contact.noteEntries, note], "updatedAt": utc_now()})
        self.repository.save(updated)
        self._record(contact_id, "note_added", "Contact note added")
        return updated

    def notes(self, contact_id: UUID) -> list[ContactNote]:
        return self._require(contact_id).noteEntries

    def update_note(self, contact_id: UUID, note_id: UUID, text: str) -> ContactRecord:
        contact = self._require(contact_id)
        if not any(note.id == note_id for note in contact.noteEntries):
            raise ContactNotFound(f"Note {note_id} was not found")
        notes = [note.model_copy(update={"text": text.strip()}) if note.id == note_id else note
                 for note in contact.noteEntries]
        updated = contact.model_copy(update={"noteEntries": notes, "updatedAt": utc_now()})
        self.repository.save(updated)
        self._record(contact_id, "note_updated", "Contact note updated")
        return updated

    def delete_note(self, contact_id: UUID, note_id: UUID) -> ContactRecord:
        contact = self._require(contact_id)
        notes = [note for note in contact.noteEntries if note.id != note_id]
        if len(notes) == len(contact.noteEntries):
            raise ContactNotFound(f"Note {note_id} was not found")
        updated = contact.model_copy(update={"noteEntries": notes, "updatedAt": utc_now()})
        self.repository.save(updated)
        self._record(contact_id, "note_deleted", "Contact note deleted")
        return updated

    def add_communication(self, contact_id: UUID, data: CommunicationCreate) -> CommunicationRecord:
        self._require(contact_id)
        communication = CommunicationRecord(**data.model_dump(), contactId=contact_id)
        self.repository.add_communication(communication)
        self._record(contact_id, "communication_logged", f"{data.type} communication logged")
        return communication

    def communications(self, contact_id: UUID) -> list[CommunicationRecord]:
        self._require(contact_id)
        return self.repository.communications(contact_id)

    def update_communication(self, contact_id: UUID, communication_id: UUID,
                             data: CommunicationUpdate) -> CommunicationRecord:
        self._require(contact_id)
        current = next((item for item in self.repository.communications(contact_id)
                        if item.id == communication_id), None)
        if current is None:
            raise ContactNotFound(f"Communication {communication_id} was not found")
        updated = CommunicationRecord.model_validate(
            current.model_dump() | data.model_dump(exclude_unset=True)
        )
        self.repository.save_communication(updated)
        self._record(contact_id, "communication_updated", f"Updated {updated.type} communication {communication_id}")
        return updated

    def delete_communication(self, contact_id: UUID, communication_id: UUID) -> None:
        self._require(contact_id)
        if not self.repository.delete_communication(contact_id, communication_id):
            raise ContactNotFound(f"Communication {communication_id} was not found")
        self._record(contact_id, "communication_deleted", f"Deleted communication {communication_id}")

    def history(self, contact_id: UUID) -> list[ContactHistoryEntry]:
        self._require(contact_id)
        return self.repository.history(contact_id)
