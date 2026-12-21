from uuid import UUID

from app.modules.resources.availability.schemas import AvailabilityEvent, ResourceAvailability, ResourceStatusUpdate
from app.modules.resources.errors import ResourceConflict, ResourceNotFound
from app.modules.resources.locking import repository_locked
from app.modules.resources.resources.schemas import ResourceStatus, utc_now


class AvailabilityService:
    def __init__(self, repository) -> None:
        self.repository = repository

    def _resource(self, resource_id: UUID):
        resource = self.repository.get_resource(resource_id)
        if resource is None or resource.archivedAt is not None:
            raise ResourceNotFound(f"Resource {resource_id} was not found")
        return resource

    def check(self, resource_id: UUID) -> ResourceAvailability:
        resource = self._resource(resource_id)
        return ResourceAvailability(resourceId=resource.id, status=resource.status,
                                     isAvailable=resource.status == ResourceStatus.AVAILABLE)

    @repository_locked
    def update(self, resource_id: UUID, payload: ResourceStatusUpdate) -> ResourceAvailability:
        resource = self._resource(resource_id)
        if self.repository.has_active_allocation(resource_id):
            raise ResourceConflict("An actively allocated resource cannot be marked available or unavailable")
        if resource.status == ResourceStatus.ALLOCATED:
            raise ResourceConflict("Allocated status is controlled by the allocation workflow")
        previous = resource.status
        updated = resource.model_copy(update={"status": payload.status, "updatedAt": utc_now()})
        event = AvailabilityEvent(
            resourceId=resource_id, previousStatus=previous, status=payload.status,
            reason=payload.reason,
        )
        self.repository.save_status_with_event(updated, event)
        return ResourceAvailability(resourceId=resource_id, status=updated.status,
                                    isAvailable=updated.status == ResourceStatus.AVAILABLE)

    def history(self, resource_id: UUID):
        self._resource(resource_id)
        return sorted(self.repository.events(resource_id), key=lambda item: item.changedAt)
