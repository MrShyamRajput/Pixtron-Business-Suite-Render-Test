from __future__ import annotations

from typing import Protocol
from uuid import UUID

from app.modules.crm.followups.schemas import FollowUpHistoryEntry, FollowUpRecord


class FollowUpRepository(Protocol):
    def get(self, follow_up_id: UUID) -> FollowUpRecord | None: ...
    def list(self) -> list[FollowUpRecord]: ...
    def add(self, follow_up: FollowUpRecord) -> FollowUpRecord: ...
    def save(self, follow_up: FollowUpRecord) -> FollowUpRecord: ...
    def add_history(self, entry: FollowUpHistoryEntry) -> None: ...
    def history(self, follow_up_id: UUID) -> list[FollowUpHistoryEntry]: ...


class InMemoryFollowUpRepository:
    """Empty per-tenant process-local Follow-up store, replaceable through DI."""

    def __init__(self) -> None:
        self._follow_ups: dict[UUID, FollowUpRecord] = {}
        self._history: dict[UUID, list[FollowUpHistoryEntry]] = {}

    def get(self, follow_up_id: UUID) -> FollowUpRecord | None:
        return self._follow_ups.get(follow_up_id)

    def list(self) -> list[FollowUpRecord]:
        return list(self._follow_ups.values())

    def add(self, follow_up: FollowUpRecord) -> FollowUpRecord:
        self._follow_ups[follow_up.id] = follow_up
        return follow_up

    def save(self, follow_up: FollowUpRecord) -> FollowUpRecord:
        self._follow_ups[follow_up.id] = follow_up
        return follow_up

    def add_history(self, entry: FollowUpHistoryEntry) -> None:
        self._history.setdefault(entry.followUpId, []).append(entry)

    def history(self, follow_up_id: UUID) -> list[FollowUpHistoryEntry]:
        return sorted(self._history.get(follow_up_id, []), key=lambda item: item.occurredAt)
