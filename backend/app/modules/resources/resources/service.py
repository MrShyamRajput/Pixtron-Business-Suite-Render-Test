from uuid import UUID

from app.modules.resources.errors import ResourceConflict, ResourceNotFound
from app.modules.resources.locking import repository_locked
from app.modules.resources.resources.schemas import (
    ResourceCreate, ResourceRecord, ResourceStatus, ResourceUpdate, utc_now,
)


class ResourceService:
    def __init__(self, repository) -> None:
        self.repository = repository

    @repository_locked
    def create(self, payload: ResourceCreate) -> ResourceRecord:
        if self.repository.asset_tag_exists(payload.assetTag):
            raise ResourceConflict(f"Asset tag '{payload.assetTag}' is already registered")
        values = payload.model_dump(exclude={"initialStatus"})
        record = ResourceRecord(**values, status=payload.initialStatus)
        return self.repository.add(record)

    def list(self, *, search=None, category=None, status=None, location=None,
             include_archived=False, sort_by="createdAt", sort_order="desc", page=1, limit=10):
        rows = self.repository.list()
        if not include_archived:
            rows = [row for row in rows if row.archivedAt is None]
        if search:
            term = search.casefold().strip()
            rows = [row for row in rows if any(term in str(value or "").casefold() for value in (
                row.assetTag, row.name, row.category.value, row.description, row.manufacturer,
                row.model, row.serialNumber, row.location,
            ))]
        if category:
            rows = [row for row in rows if row.category == category]
        if status:
            rows = [row for row in rows if row.status == status]
        if location:
            rows = [row for row in rows if (row.location or "").casefold() == location.casefold()]
        if sort_by not in {"assetTag", "name", "category", "status", "location", "purchaseDate", "createdAt", "updatedAt"}:
            raise ValueError(f"Unsupported sortBy value: {sort_by}")
        rows.sort(key=lambda row: (getattr(row, sort_by) is not None,
                                   getattr(row, sort_by).value if isinstance(getattr(row, sort_by), ResourceStatus)
                                   else getattr(row, sort_by).value if hasattr(getattr(row, sort_by), "value")
                                   else getattr(row, sort_by) or ""), reverse=sort_order == "desc")
        total = len(rows)
        start = (page - 1) * limit
        return rows[start:start + limit], total

    def get(self, resource_id: UUID, *, include_archived=False) -> ResourceRecord:
        row = self.repository.get(resource_id)
        if row is None or (row.archivedAt is not None and not include_archived):
            raise ResourceNotFound(f"Resource {resource_id} was not found")
        return row

    @repository_locked
    def update(self, resource_id: UUID, payload: ResourceUpdate) -> ResourceRecord:
        current = self.get(resource_id)
        values = payload.model_dump(exclude_unset=True)
        updated = ResourceRecord.model_validate(
            current.model_dump() | values | {"updatedAt": utc_now()}
        )
        if self.repository.asset_tag_exists(updated.assetTag, except_id=resource_id):
            raise ResourceConflict("Asset tag is already registered")
        return self.repository.save(updated)

    @repository_locked
    def archive(self, resource_id: UUID) -> ResourceRecord:
        current = self.get(resource_id)
        if self.repository.has_active_allocation(resource_id):
            raise ResourceConflict("Return or reallocate this resource before archiving it")
        archived = current.model_copy(update={"archivedAt": utc_now(), "updatedAt": utc_now()})
        return self.repository.save(archived)
