from __future__ import annotations

from datetime import date, datetime, timezone
from uuid import UUID

from app.modules.crm.followups.repository import FollowUpRepository
from app.modules.crm.followups.schemas import (
    FollowUpAssignment,
    FollowUpComplete,
    FollowUpCreate,
    FollowUpHistoryEntry,
    FollowUpRecord,
    FollowUpReschedule,
    FollowUpStatus,
    FollowUpSummary,
    FollowUpTab,
    FollowUpUpdate,
    RelatedRecordType,
    utc_now,
)


class FollowUpNotFound(Exception):
    pass


class FollowUpLocked(Exception):
    pass


class FollowUpService:
    def __init__(self, repository: FollowUpRepository, actor_id: UUID | None = None) -> None:
        self.repository = repository
        self.actor_id = actor_id

    def _require(self, follow_up_id: UUID) -> FollowUpRecord:
        follow_up = self.repository.get(follow_up_id)
        if follow_up is None:
            raise FollowUpNotFound(f"Follow-up {follow_up_id} was not found")
        return follow_up

    def _require_pending(self, follow_up_id: UUID) -> FollowUpRecord:
        follow_up = self._require(follow_up_id)
        if follow_up.status != FollowUpStatus.PENDING:
            raise FollowUpLocked(f"{follow_up.status.value} follow-ups cannot be changed")
        return follow_up

    def _record(self, follow_up_id: UUID, action: str, details: str) -> None:
        self.repository.add_history(FollowUpHistoryEntry(followUpId=follow_up_id, actorId=self.actor_id,
                                                          action=action, details=details))

    @staticmethod
    def _today():
        # The API contract does not define a tenant timezone. Until it does, calendar
        # tabs use the UTC date consistently with the backend's timestamp convention.
        return datetime.now(timezone.utc).date()

    def _matches_tab(self, item: FollowUpRecord, tab: FollowUpTab, today) -> bool:
        if tab == FollowUpTab.ALL:
            return item.status != FollowUpStatus.CANCELLED
        if tab == FollowUpTab.COMPLETED:
            return item.status == FollowUpStatus.COMPLETED
        if item.status != FollowUpStatus.PENDING:
            return False
        if tab == FollowUpTab.TODAY:
            return item.date == today
        if tab == FollowUpTab.UPCOMING:
            return item.date > today
        if tab == FollowUpTab.OVERDUE:
            return item.date < today
        return True

    def list(
        self,
        *,
        tab: FollowUpTab = FollowUpTab.ALL,
        search: str | None = None,
        types: list[str] | None = None,
        status: str | None = None,
        assigned_to: str | None = None,
        reminder: str | None = None,
        related_record_type: RelatedRecordType | None = None,
        related_record_id: UUID | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        sort_by: str = "createdAt",
        sort_order: str = "desc",
        page: int = 1,
        limit: int = 10,
    ) -> tuple[list[FollowUpRecord], int]:
        items = self.repository.list()
        today = self._today()
        items = [item for item in items if self._matches_tab(item, tab, today)]
        if search:
            term = search.casefold()
            items = [item for item in items if any(term in str(value or "").casefold() for value in (
                item.customerName, item.companyName, item.title, item.type, item.assignedTo, item.description,
            ))]
        if types:
            type_values = {value.casefold() for value in types}
            items = [item for item in items if item.type.casefold() in type_values]
        if status:
            items = [item for item in items if item.status.value.casefold() == status.casefold()]
        if assigned_to:
            items = [item for item in items if (item.assignedTo or "").casefold() == assigned_to.casefold()]
        if reminder:
            items = [item for item in items if (item.reminder or "").casefold() == reminder.casefold()]
        if related_record_type:
            items = [item for item in items if item.relatedRecordType == related_record_type]
        if related_record_id:
            items = [item for item in items if item.relatedRecordId == related_record_id]
        if start_date:
            items = [item for item in items if item.date >= start_date]
        if end_date:
            items = [item for item in items if item.date <= end_date]

        allowed_sort = {"customerName", "companyName", "title", "type", "date", "time", "assignedTo",
                        "status", "createdAt", "updatedAt"}
        if sort_by not in allowed_sort:
            raise ValueError(f"Unsupported sortBy value: {sort_by}")
        items.sort(key=lambda item: (getattr(item, sort_by) is not None,
                                    getattr(item, sort_by) if getattr(item, sort_by) is not None else ""),
                   reverse=sort_order == "desc")
        total = len(items)
        start = (page - 1) * limit
        return items[start:start + limit], total

    def get(self, follow_up_id: UUID) -> FollowUpRecord:
        return self._require(follow_up_id)

    def create(self, data: FollowUpCreate) -> FollowUpRecord:
        now = utc_now()
        item = FollowUpRecord(**data.model_dump(), createdAt=now, updatedAt=now)
        self.repository.add(item)
        self._record(item.id, "created", "Follow-up scheduled")
        return item

    def update(self, follow_up_id: UUID, data: FollowUpUpdate) -> FollowUpRecord:
        current = self._require_pending(follow_up_id)
        values = current.model_dump()
        values.update(data.model_dump(exclude_unset=True))
        values.update(id=current.id, status=current.status, completionNotes=current.completionNotes,
                      completedAt=current.completedAt, cancelledAt=current.cancelledAt,
                      createdAt=current.createdAt, updatedAt=utc_now())
        updated = FollowUpRecord.model_validate(values)
        self.repository.save(updated)
        self._record(follow_up_id, "updated", "Follow-up details updated")
        return updated

    def assign(self, follow_up_id: UUID, data: FollowUpAssignment) -> FollowUpRecord:
        item = self._require_pending(follow_up_id)
        updated = item.model_copy(update={"assignedTo": data.assignedTo, "updatedAt": utc_now()})
        self.repository.save(updated)
        self._record(follow_up_id, "assigned", f"Assigned to {data.assignedTo}")
        return updated

    def reschedule(self, follow_up_id: UUID, data: FollowUpReschedule) -> FollowUpRecord:
        item = self._require_pending(follow_up_id)
        updated = item.model_copy(update={"date": data.date, "time": data.time,
                                          "reminder": data.reminder,
                                          "reminderAt": data.reminderAt if "reminderAt" in data.model_fields_set
                                          else item.reminderAt,
                                          "updatedAt": utc_now()})
        self.repository.save(updated)
        self._record(follow_up_id, "rescheduled", f"Rescheduled to {data.date.isoformat()} {data.time.isoformat()}")
        return updated

    def complete(self, follow_up_id: UUID, data: FollowUpComplete) -> FollowUpRecord:
        item = self._require_pending(follow_up_id)
        now = utc_now()
        updated = item.model_copy(update={"status": FollowUpStatus.COMPLETED,
                                          "completionNotes": data.completionNotes,
                                          "completedAt": now, "updatedAt": now})
        self.repository.save(updated)
        self._record(follow_up_id, "completed", "Follow-up completed")
        return updated

    def cancel(self, follow_up_id: UUID) -> FollowUpRecord:
        item = self._require(follow_up_id)
        if item.status == FollowUpStatus.CANCELLED:
            return item
        if item.status == FollowUpStatus.COMPLETED:
            raise FollowUpLocked("Completed follow-ups cannot be cancelled")
        now = utc_now()
        updated = item.model_copy(update={"status": FollowUpStatus.CANCELLED,
                                          "cancelledAt": now, "updatedAt": now})
        self.repository.save(updated)
        self._record(follow_up_id, "cancelled", "Follow-up cancelled")
        return updated

    def cancel_many(self, ids: list[UUID]) -> tuple[list[UUID], list[UUID]]:
        cancelled, missing = [], []
        if any((item := self.repository.get(follow_up_id)) is not None
               and item.status == FollowUpStatus.COMPLETED for follow_up_id in ids):
            raise FollowUpLocked("Completed follow-ups cannot be cancelled")
        for follow_up_id in ids:
            if self.repository.get(follow_up_id) is None:
                missing.append(follow_up_id)
                continue
            self.cancel(follow_up_id)
            cancelled.append(follow_up_id)
        return cancelled, missing

    def reminders(self) -> list[FollowUpRecord]:
        return [item for item in self.repository.list()
                if item.status == FollowUpStatus.PENDING and item.reminder]

    def overdue(self) -> list[FollowUpRecord]:
        today = self._today()
        return [item for item in self.repository.list()
                if item.status == FollowUpStatus.PENDING and item.date < today]

    def summary(self) -> FollowUpSummary:
        items = self.repository.list()
        today = self._today()
        visible = [item for item in items if item.status != FollowUpStatus.CANCELLED]
        pending = [item for item in items if item.status == FollowUpStatus.PENDING]
        return FollowUpSummary(
            all=len(visible),
            today=sum(item.date == today for item in pending),
            upcoming=sum(item.date > today for item in pending),
            overdue=sum(item.date < today for item in pending),
            completed=sum(item.status == FollowUpStatus.COMPLETED for item in visible),
        )
