from __future__ import annotations

from uuid import UUID
from functools import wraps

from app.modules.resources.allocation.schemas import (
    AllocationEvent, AllocationIssue, AllocationRecord, AllocationReturn,
    AllocationStatus, AllocationTransfer, AssigneeType, utc_now,
)
from app.modules.resources.errors import ResourceConflict, ResourceNotFound, ResourceRuleError
from app.modules.resources.resources.schemas import AvailabilityEvent, ResourceStatus


def allocation_transaction(operation):
    @wraps(operation)
    def wrapped(self, *args, **kwargs):
        with self.repository.transaction():
            return operation(self, *args, **kwargs)
    return wrapped


class AllocationService:
    def __init__(self, repository) -> None:
        self.repository = repository

    def _resource(self, resource_id: UUID):
        resource = self.repository.get_resource(resource_id)
        if resource is None or resource.archivedAt is not None:
            raise ResourceNotFound(f"Resource {resource_id} was not found")
        return resource

    def _active(self, allocation_id: UUID) -> AllocationRecord:
        allocation = self.repository.get(allocation_id)
        if allocation is None:
            raise ResourceNotFound(f"Allocation {allocation_id} was not found")
        if allocation.status != AllocationStatus.ACTIVE:
            raise ResourceConflict(f"Allocation {allocation_id} is no longer active")
        return allocation

    @allocation_transaction
    def issue(self, resource_id: UUID, payload: AllocationIssue) -> AllocationRecord:
        resource = self._resource(resource_id)
        if resource.status != ResourceStatus.AVAILABLE:
            raise ResourceConflict(f"Resource cannot be issued while its status is '{resource.status.value}'")
        if any(item.resourceId == resource_id and item.status == AllocationStatus.ACTIVE
               for item in self.repository.list()):
            raise ResourceConflict("Resource already has an active allocation")
        issued_at = payload.issuedAt or utc_now()
        values = payload.model_dump(exclude={"issuedAt"})
        allocation = AllocationRecord(
            resourceId=resource_id, **values, issuedAt=issued_at,
            events=[AllocationEvent(action="Issued", toAssigneeType=payload.assigneeType,
                                    toAssigneeId=payload.assigneeId, occurredAt=issued_at, notes=payload.notes)],
        )
        self.repository.add(allocation)
        self.repository.save_resource(resource.model_copy(update={"status": ResourceStatus.ALLOCATED,
                                                                  "updatedAt": utc_now()}))
        self.repository.add_availability_event(resource_id, AvailabilityEvent(
            resourceId=resource_id, previousStatus=resource.status, status=ResourceStatus.ALLOCATED,
            reason=f"Issued to {payload.assigneeType.value} {payload.assigneeId}", changedAt=issued_at,
        ))
        return allocation

    def get(self, allocation_id: UUID) -> AllocationRecord:
        allocation = self.repository.get(allocation_id)
        if allocation is None:
            raise ResourceNotFound(f"Allocation {allocation_id} was not found")
        return allocation

    def list(self, *, resource_id=None, assignee_type=None, assignee_id=None, status=None,
             sort_order="desc", page=1, limit=10):
        rows = self.repository.list()
        if resource_id:
            rows = [row for row in rows if row.resourceId == resource_id]
        if assignee_type:
            rows = [row for row in rows if row.assigneeType == assignee_type]
        if assignee_id:
            rows = [row for row in rows if row.assigneeId == assignee_id]
        if status:
            rows = [row for row in rows if row.status == status]
        rows.sort(key=lambda row: (row.issuedAt, str(row.id)), reverse=sort_order == "desc")
        total = len(rows)
        offset = (page - 1) * limit
        return rows[offset:offset + limit], total

    def for_resource(self, resource_id: UUID):
        self._resource(resource_id)
        rows = [row for row in self.repository.list() if row.resourceId == resource_id]
        return sorted(rows, key=lambda row: row.issuedAt, reverse=True)

    def active_for_employee(self, employee_id: UUID) -> list[AllocationRecord]:
        with self.repository.lock:
            rows = [
                row for row in self.repository.list()
                if row.assigneeType == AssigneeType.EMPLOYEE
                and row.assigneeId == employee_id
                and row.status == AllocationStatus.ACTIVE
            ]
        return sorted(rows, key=lambda row: (row.issuedAt, str(row.id)), reverse=True)

    @allocation_transaction
    def return_resource(self, allocation_id: UUID, payload: AllocationReturn) -> AllocationRecord:
        allocation = self._active(allocation_id)
        resource = self._resource(allocation.resourceId)
        returned_at = payload.returnedAt or utc_now()
        if returned_at < allocation.issuedAt:
            raise ResourceRuleError("returnedAt cannot be earlier than issuedAt")
        updated = allocation.model_copy(update={
            "status": AllocationStatus.RETURNED,
            "returnedAt": returned_at,
            "endedAt": returned_at,
            "updatedAt": utc_now(),
            "events": [*allocation.events, AllocationEvent(action="Returned", fromAssigneeType=allocation.assigneeType,
                                                             fromAssigneeId=allocation.assigneeId,
                                                             occurredAt=returned_at, notes=payload.notes)],
        })
        self.repository.save(updated)
        self.repository.save_resource(resource.model_copy(update={"status": ResourceStatus.AVAILABLE,
                                                                  "updatedAt": utc_now()}))
        self.repository.add_availability_event(allocation.resourceId, AvailabilityEvent(
            resourceId=allocation.resourceId, previousStatus=resource.status,
            status=ResourceStatus.AVAILABLE, reason="Resource returned", changedAt=returned_at,
        ))
        return updated

    @allocation_transaction
    def transfer(self, allocation_id: UUID, payload: AllocationTransfer) -> AllocationRecord:
        allocation = self._active(allocation_id)
        transferred_at = payload.transferredAt or utc_now()
        if transferred_at < allocation.issuedAt:
            raise ResourceRuleError("transferredAt cannot be earlier than issuedAt")
        if payload.expectedReturnAt and payload.expectedReturnAt < transferred_at:
            raise ResourceRuleError("expectedReturnAt cannot be before transferredAt")
        updated = allocation.model_copy(update={
            "assigneeType": payload.assigneeType,
            "assigneeId": payload.assigneeId,
            "expectedReturnAt": payload.expectedReturnAt if "expectedReturnAt" in payload.model_fields_set
            else allocation.expectedReturnAt,
            "notes": payload.notes if payload.notes is not None else allocation.notes,
            "updatedAt": utc_now(),
            "events": [*allocation.events, AllocationEvent(
                action="Transferred", fromAssigneeType=allocation.assigneeType, fromAssigneeId=allocation.assigneeId,
                toAssigneeType=payload.assigneeType, toAssigneeId=payload.assigneeId,
                occurredAt=transferred_at, notes=payload.notes)],
        })
        return self.repository.save(updated)

    @allocation_transaction
    def reallocate(self, allocation_id: UUID, payload: AllocationIssue) -> AllocationRecord:
        allocation = self._active(allocation_id)
        self._resource(allocation.resourceId)
        issued_at = payload.issuedAt or utc_now()
        if issued_at < allocation.issuedAt:
            raise ResourceRuleError("reallocation issue time cannot be earlier than the original issue time")
        if payload.expectedReturnAt and payload.expectedReturnAt < issued_at:
            raise ResourceRuleError("expectedReturnAt cannot be before the reallocation issue time")
        closed = allocation.model_copy(update={
            "status": AllocationStatus.REALLOCATED, "endedAt": issued_at, "updatedAt": utc_now(),
            "events": [*allocation.events, AllocationEvent(
                action="Reallocated", fromAssigneeType=allocation.assigneeType,
                fromAssigneeId=allocation.assigneeId, toAssigneeType=payload.assigneeType,
                toAssigneeId=payload.assigneeId, occurredAt=issued_at, notes=payload.notes)],
        })
        self.repository.save(closed)
        values = payload.model_dump(exclude={"issuedAt"})
        replacement = AllocationRecord(
            resourceId=allocation.resourceId, **values, issuedAt=issued_at,
            events=[AllocationEvent(action="Reallocated", fromAssigneeType=allocation.assigneeType,
                                    fromAssigneeId=allocation.assigneeId, toAssigneeType=payload.assigneeType,
                                    toAssigneeId=payload.assigneeId, occurredAt=issued_at, notes=payload.notes)],
        )
        return self.repository.add(replacement)
