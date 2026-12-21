from __future__ import annotations

from threading import Lock
from typing import Protocol
from uuid import UUID

from app.modules.crm.opportunities.schemas import OpportunityHistoryEntry, OpportunityRecord


class OpportunityRepository(Protocol):
    def next_daily_sequence(self, date_key: str) -> int: ...
    def get(self, opportunity_id: UUID) -> OpportunityRecord | None: ...
    def list(self) -> list[OpportunityRecord]: ...
    def add(self, opportunity: OpportunityRecord) -> OpportunityRecord: ...
    def save(self, opportunity: OpportunityRecord) -> OpportunityRecord: ...
    def delete(self, opportunity_id: UUID) -> bool: ...
    def add_history(self, entry: OpportunityHistoryEntry) -> None: ...
    def history(self, opportunity_id: UUID) -> list[OpportunityHistoryEntry]: ...


class InMemoryOpportunityRepository:
    """Empty per-tenant process-local store, replaceable through dependency injection."""

    def __init__(self) -> None:
        self._opportunities: dict[UUID, OpportunityRecord] = {}
        self._history: list[OpportunityHistoryEntry] = []
        self._daily_sequences: dict[str, int] = {}
        self._sequence_lock = Lock()

    def next_daily_sequence(self, date_key: str) -> int:
        with self._sequence_lock:
            sequence = self._daily_sequences.get(date_key, 0) + 1
            self._daily_sequences[date_key] = sequence
            return sequence

    def get(self, opportunity_id: UUID) -> OpportunityRecord | None:
        return self._opportunities.get(opportunity_id)

    def list(self) -> list[OpportunityRecord]:
        return list(self._opportunities.values())

    def add(self, opportunity: OpportunityRecord) -> OpportunityRecord:
        self._opportunities[opportunity.id] = opportunity
        return opportunity

    def save(self, opportunity: OpportunityRecord) -> OpportunityRecord:
        self._opportunities[opportunity.id] = opportunity
        return opportunity

    def delete(self, opportunity_id: UUID) -> bool:
        return self._opportunities.pop(opportunity_id, None) is not None

    def add_history(self, entry: OpportunityHistoryEntry) -> None:
        self._history.append(entry)

    def history(self, opportunity_id: UUID) -> list[OpportunityHistoryEntry]:
        return sorted((entry for entry in self._history if entry.opportunityId == opportunity_id),
                      key=lambda entry: entry.occurredAt)
