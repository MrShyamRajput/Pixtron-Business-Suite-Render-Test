from __future__ import annotations

from datetime import datetime
from threading import Lock
from typing import Protocol
from uuid import UUID

from app.modules.crm.leads.schemas import LeadHistoryEntry, LeadRecord


class LeadRepository(Protocol):
    def next_daily_sequence(self, date_key: str) -> int: ...
    def get(self, lead_id: UUID) -> LeadRecord | None: ...
    def list(self) -> list[LeadRecord]: ...
    def add(self, lead: LeadRecord) -> LeadRecord: ...
    def save(self, lead: LeadRecord) -> LeadRecord: ...
    def archive(self, lead_id: UUID, archived_at: datetime) -> bool: ...
    def add_history(self, entry: LeadHistoryEntry) -> None: ...
    def history(self, lead_id: UUID) -> list[LeadHistoryEntry]: ...


class InMemoryLeadRepository:
    """Per-process storage. Starts empty and can be replaced through dependency injection."""

    def __init__(self) -> None:
        self._leads: dict[UUID, LeadRecord] = {}
        self._history: dict[UUID, list[LeadHistoryEntry]] = {}
        self._daily_sequences: dict[str, int] = {}
        self._sequence_lock = Lock()

    def next_daily_sequence(self, date_key: str) -> int:
        """Return a process-safe sequence for the given UTC calendar date."""
        with self._sequence_lock:
            sequence = self._daily_sequences.get(date_key, 0) + 1
            self._daily_sequences[date_key] = sequence
            return sequence

    def get(self, lead_id: UUID) -> LeadRecord | None:
        return self._leads.get(lead_id)

    def list(self) -> list[LeadRecord]:
        return list(self._leads.values())

    def add(self, lead: LeadRecord) -> LeadRecord:
        self._leads[lead.id] = lead
        return lead

    def save(self, lead: LeadRecord) -> LeadRecord:
        self._leads[lead.id] = lead
        return lead

    def archive(self, lead_id: UUID, archived_at: datetime) -> bool:
        lead = self._leads.get(lead_id)
        if lead is None or lead.archivedAt is not None:
            return False
        self._leads[lead_id] = lead.model_copy(
            update={"archivedAt": archived_at, "updatedAt": archived_at}
        )
        return True

    def add_history(self, entry: LeadHistoryEntry) -> None:
        self._history.setdefault(entry.leadId, []).append(entry)

    def history(self, lead_id: UUID) -> list[LeadHistoryEntry]:
        return sorted(self._history.get(lead_id, []), key=lambda entry: entry.occurredAt)
