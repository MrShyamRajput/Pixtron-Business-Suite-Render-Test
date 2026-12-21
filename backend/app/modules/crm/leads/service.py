from __future__ import annotations

import re
from datetime import date
from uuid import UUID
from collections.abc import Callable

from app.modules.crm.leads.repository import LeadRepository
from app.modules.crm.leads.schemas import (
    LeadCreate,
    LeadActivity,
    LeadActivityCreate,
    LeadHistoryEntry,
    LeadNurtureInput,
    LeadNote,
    LeadRequalificationInput,
    LeadRecord,
    LeadSummary,
    LeadUpdate,
    utc_now,
)


class LeadNotFound(Exception):
    pass


class LeadRuleError(Exception):
    """A requested lead transition conflicts with its current lifecycle state."""


class LeadService:
    def __init__(self, repository: LeadRepository, actor_id: UUID | None = None,
                 validate_assignment: Callable[[LeadCreate], None] | None = None) -> None:
        self.repository = repository
        self.actor_id = actor_id
        self.validate_assignment = validate_assignment

    def _require(self, lead_id: UUID) -> LeadRecord:
        lead = self.repository.get(lead_id)
        if lead is None or lead.archivedAt is not None:
            raise LeadNotFound(f"Lead {lead_id} was not found")
        return lead

    def _record(self, lead_id: UUID, action: str, details: str) -> None:
        self.repository.add_history(LeadHistoryEntry(leadId=lead_id, actorId=self.actor_id,
                                                     action=action, details=details))

    @staticmethod
    def _code_prefix(status: str) -> str | None:
        return {
            "new": "L",
            "contacted": "L/C",
            "qualified": "L/C/Q",
        }.get(status.strip().casefold())

    def _new_lead_code(self, status: str, now) -> str:
        """Create L[/C[/Q]]/MM-DDD-YYYY/NNNN, using UTC month and Julian day."""
        prefix = self._code_prefix(status) or "L"
        date_key = now.strftime("%Y-%m-%d")
        sequence = self.repository.next_daily_sequence(date_key)
        return f"{prefix}/{now.month:02d}-{now.timetuple().tm_yday:03d}-{now.year:04d}/{sequence:04d}"

    def _code_for_status(self, lead: LeadRecord, status: str) -> str:
        """Change only the stage prefix; retain the original date and sequence."""
        prefix = self._code_prefix(status)
        if prefix is None:
            return lead.leadCode
        match = re.fullmatch(r"(?:L|L/C|L/C/Q)/(\d{2}-\d{3}-\d{4}/\d+)", lead.leadCode)
        if not match:
            return lead.leadCode
        return f"{prefix}/{match.group(1)}"

    def list(
        self,
        *,
        search: str | None = None,
        status: str | None = None,
        source: str | None = None,
        assigned_to: str | None = None,
        follow_up_from: date | None = None,
        follow_up_to: date | None = None,
        nurture_category: str | None = None,
        requalification_status: str | None = None,
        sort_by: str = "createdAt",
        sort_order: str = "desc",
        page: int = 1,
        limit: int = 10,
    ) -> tuple[list[LeadRecord], int]:
        leads = [item for item in self.repository.list() if item.archivedAt is None]
        if search:
            term = search.casefold()
            leads = [lead for lead in leads if any(term in str(value or "").casefold() for value in (
                f"{lead.firstName} {lead.lastName}", lead.firstName, lead.lastName,
                lead.mobile, lead.accountName, lead.department,
                lead.website, lead.description, lead.referredBy, lead.assignedTo,
                lead.statusDescription, lead.sourceDescription, lead.leadCode,
                lead.interestedProductOrService, lead.notQualifiedReason, lead.nurtureCategory,
                lead.nextFollowUpActivity, lead.requalificationStatus,
                *(email.email for email in lead.emails),
            ))]
        if status:
            leads = [lead for lead in leads if lead.status.casefold() == status.casefold()]
        if source:
            leads = [lead for lead in leads if (lead.source or "").casefold() == source.casefold()]
        if assigned_to:
            leads = [lead for lead in leads if (lead.assignedTo or "").casefold() == assigned_to.casefold()]
        if follow_up_from:
            leads = [lead for lead in leads if lead.followUpAt is not None
                     and lead.followUpAt.date() >= follow_up_from]
        if follow_up_to:
            leads = [lead for lead in leads if lead.followUpAt is not None
                     and lead.followUpAt.date() <= follow_up_to]
        if nurture_category:
            leads = [lead for lead in leads if (lead.nurtureCategory or "").casefold() == nurture_category.casefold()]
        if requalification_status:
            leads = [lead for lead in leads if (lead.requalificationStatus or "").casefold()
                     == requalification_status.casefold()]

        allowed_sort = {"firstName", "lastName", "status", "source", "assignedTo", "createdAt", "updatedAt", "leadCode",
                        "accountName", "customerName", "mobile", "followUpAt", "website",
                        "opportunityAmount", "referredBy", "nurtureCategory", "leadScore",
                        "lastContactedAt", "requalificationStatus"}
        if sort_by not in allowed_sort:
            raise ValueError(f"Unsupported sortBy value: {sort_by}")
        def sort_value(lead: LeadRecord):
            if sort_by == "customerName":
                value = f"{lead.firstName} {lead.lastName}".casefold()
            else:
                value = getattr(lead, sort_by)
            return value is not None, value if value is not None else ""

        leads.sort(key=sort_value, reverse=sort_order == "desc")
        total = len(leads)
        start = (page - 1) * limit
        return leads[start:start + limit], total

    def get(self, lead_id: UUID) -> LeadRecord:
        return self._require(lead_id)

    def create(self, data: LeadCreate) -> LeadRecord:
        if self.validate_assignment is not None:
            self.validate_assignment(data)
        now = utc_now()
        if data.status.casefold() == "nurture" and (not data.notQualifiedReason or data.followUpAt is None):
            raise LeadRuleError("A Nurture lead requires notQualifiedReason and followUpAt")
        lead = LeadRecord(**data.model_dump(), leadCode=self._new_lead_code(data.status, now),
                          createdAt=now, updatedAt=now)
        if data.status.casefold() == "nurture":
            lead = lead.model_copy(update={"qualificationOutcome": "Not Qualified",
                                           "requalificationStatus": "Pending"})
        self.repository.add(lead)
        self._record(lead.id, "created", "Lead created")
        if data.notes:
            self.add_note(lead.id, data.notes)
        return self._require(lead.id)

    def update(self, lead_id: UUID, data: LeadUpdate) -> LeadRecord:
        current = self._require(lead_id)
        values = current.model_dump()
        values.update(data.model_dump(exclude_unset=True))
        if self.validate_assignment is not None:
            self.validate_assignment(LeadCreate.model_validate(values))
        if values.get("status", "").casefold() == "nurture":
            if not values.get("notQualifiedReason") or values.get("followUpAt") is None:
                raise LeadRuleError("A Nurture lead requires notQualifiedReason and followUpAt")
            values["qualificationOutcome"] = "Not Qualified"
            values["requalificationStatus"] = values.get("requalificationStatus") or "Pending"
        elif data.status is not None and data.status.casefold() == "not qualified":
            values["qualificationOutcome"] = "Not Qualified"
        if current.status.casefold() == "nurture" and data.status is not None and data.status.casefold() == "qualified":
            raise LeadRuleError("Use the requalification action to move a Nurture lead to Qualified")
        if data.status is not None and data.status.casefold() != current.status.casefold():
            values["leadCode"] = self._code_for_status(current, data.status)
        values.update(id=current.id, createdAt=current.createdAt, updatedAt=utc_now(),
                      noteEntries=current.noteEntries)
        updated = LeadRecord.model_validate(values)
        self.repository.save(updated)
        if current.status.casefold() != updated.status.casefold():
            self._record(lead_id, "status_changed",
                         f"Status changed from {current.status} to {updated.status}; lead code {current.leadCode} to {updated.leadCode}")
        else:
            self._record(lead_id, "updated", "Lead details updated")
        return updated

    def update_status(self, lead_id: UUID, status: str) -> LeadRecord:
        lead = self._require(lead_id)
        old_status = lead.status
        next_status = status.strip()
        if next_status.casefold() == "nurture" and (not lead.notQualifiedReason or lead.followUpAt is None):
            raise LeadRuleError("A Nurture lead requires notQualifiedReason and followUpAt; use the nurture action")
        if old_status.casefold() == "nurture" and next_status.casefold() == "qualified":
            raise LeadRuleError("Use the requalification action to move a Nurture lead to Qualified")
        updated = lead.model_copy(update={"status": next_status,
                                          "leadCode": self._code_for_status(lead, next_status),
                                          "qualificationOutcome": "Not Qualified" if next_status.casefold() in {"nurture", "not qualified"} else lead.qualificationOutcome,
                                          "requalificationStatus": (lead.requalificationStatus or "Pending") if next_status.casefold() == "nurture" else lead.requalificationStatus,
                                          "updatedAt": utc_now()})
        self.repository.save(updated)
        if old_status != updated.status:
            self._record(lead_id, "status_changed",
                         f"Status changed from {old_status} to {updated.status}; lead code {lead.leadCode} to {updated.leadCode}")
        return updated

    def move_to_nurture(self, lead_id: UUID, data: LeadNurtureInput) -> LeadRecord:
        lead = self._require(lead_id)
        if lead.status.casefold() in {"qualified", "converted", "closed won", "closed lost"}:
            raise LeadRuleError(f"A {lead.status} lead cannot be moved to Nurture")
        previous = lead.status
        values = data.model_dump(exclude={"assignedTo"}, exclude_unset=True)
        if data.assignedTo is not None:
            values["assignedTo"] = data.assignedTo.strip()
        updated = lead.model_copy(update=values | {
            "status": "Nurture",
            "qualificationOutcome": "Not Qualified",
            "requalificationStatus": "Pending",
            "updatedAt": utc_now(),
        })
        self.repository.save(updated)
        self._record(lead_id, "moved_to_nurture",
                     f"Lead moved from {previous} to Nurture; reason: {data.notQualifiedReason}")
        return updated

    def requalify(self, lead_id: UUID, data: LeadRequalificationInput) -> LeadRecord:
        lead = self._require(lead_id)
        if lead.status.casefold() != "nurture":
            raise LeadRuleError("Only a Nurture lead can be requalified")
        qualified = data.outcome == "Qualified"
        changes = {
            "status": "Qualified" if qualified else "Nurture",
            "leadCode": self._code_for_status(lead, "Qualified") if qualified else lead.leadCode,
            "qualificationOutcome": "Qualified" if qualified else "Not Qualified",
            "requalificationStatus": "Qualified" if qualified else "Still Not Qualified",
            "lastContactedAt": data.contactedAt,
            "updatedAt": utc_now(),
        }
        if qualified:
            changes.update(followUpAt=None, nextFollowUpActivity=None)
        else:
            changes.update(followUpAt=data.nextFollowUpAt,
                           nextFollowUpActivity=data.nextFollowUpActivity)
        updated = lead.model_copy(update=changes)
        self.repository.save(updated)
        self._record(lead_id, "requalified",
                     f"Nurture lead requalification outcome: {data.outcome}")
        if data.notes:
            return self.add_note(lead_id, data.notes)
        return updated

    def assign(self, lead_id: UUID, assigned_to: str) -> LeadRecord:
        lead = self._require(lead_id)
        previous_assignee = lead.assignedTo
        updated = lead.model_copy(update={"assignedTo": assigned_to.strip(), "updatedAt": utc_now()})
        self.repository.save(updated)
        self._record(lead_id, "assigned", f"Assignee changed from {previous_assignee or 'unassigned'} to {assigned_to}")
        return updated

    def mark_converted(self, lead_id: UUID, *, account_id: UUID | None,
                       contact_id: UUID | None) -> LeadRecord:
        lead = self._require(lead_id)
        if lead.status.casefold() != "qualified":
            raise LeadRuleError("Only a Qualified lead can be converted")
        updated = lead.model_copy(update={"status": "Converted", "convertedAccountId": account_id,
                                          "convertedContactId": contact_id, "updatedAt": utc_now()})
        self.repository.save(updated)
        self._record(lead_id, "converted",
                     f"Converted to account {account_id or 'none'} and contact {contact_id or 'none'}")
        return updated

    def delete_many(self, ids: list[UUID]) -> tuple[list[UUID], list[UUID]]:
        deleted, missing = [], []
        for lead_id in ids:
            archived = self.repository.archive(lead_id, utc_now())
            (deleted if archived else missing).append(lead_id)
            if archived:
                self._record(lead_id, "archived", "Lead archived")
        return deleted, missing

    def add_note(self, lead_id: UUID, text: str) -> LeadRecord:
        lead = self._require(lead_id)
        note = LeadNote(text=text.strip())
        updated = lead.model_copy(update={"noteEntries": [*lead.noteEntries, note], "updatedAt": utc_now()})
        self.repository.save(updated)
        self._record(lead_id, "note_added", "Lead note added")
        return updated

    def delete_note(self, lead_id: UUID, note_id: UUID) -> LeadRecord:
        lead = self._require(lead_id)
        notes = [note for note in lead.noteEntries if note.id != note_id]
        if len(notes) == len(lead.noteEntries):
            raise LeadNotFound(f"Note {note_id} was not found")
        updated = lead.model_copy(update={"noteEntries": notes, "updatedAt": utc_now()})
        self.repository.save(updated)
        self._record(lead_id, "note_deleted", "Lead note deleted")
        return updated

    def summary(self) -> LeadSummary:
        counts: dict[str, int] = {}
        for lead in self.repository.list():
            if lead.archivedAt is not None:
                continue
            counts[lead.status] = counts.get(lead.status, 0) + 1
        return LeadSummary(total=sum(counts.values()), byStatus=counts)

    def history(self, lead_id: UUID) -> list[LeadHistoryEntry]:
        self._require(lead_id)
        return self.repository.history(lead_id)

    def notes(self, lead_id: UUID) -> list[LeadNote]:
        return self._require(lead_id).noteEntries

    def activities(self, lead_id: UUID) -> list[LeadActivity]:
        return self._require(lead_id).activities

    def add_activity(self, lead_id: UUID, data: LeadActivityCreate) -> LeadActivity:
        lead = self._require(lead_id)
        activity = LeadActivity(**data.model_dump(), leadId=lead_id)
        updated = lead.model_copy(update={"activities": [*lead.activities, activity], "updatedAt": utc_now()})
        self.repository.save(updated)
        self._record(lead_id, "activity_added", f"{activity.type} activity recorded: {activity.subject}")
        return activity
