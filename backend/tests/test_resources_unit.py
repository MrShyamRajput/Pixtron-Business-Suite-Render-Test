from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace

import pytest

from app.modules.resources.availability.service import AvailabilityService
from app.modules.resources.errors import ResourceConflict
from app.modules.resources.repository import (
    InMemoryAvailabilityRepository,
    InMemoryResourceRepository,
    InMemoryResourcesStore,
)
from app.modules.resources.resources.schemas import ResourceCreate, ResourceStatusUpdate
from app.modules.resources.resources.service import ResourceService


def _resource(tag="ASSET-1"):
    return ResourceCreate(assetTag=tag, name="Test asset", category="Laptop")


def test_duplicate_asset_tags_are_serialized_case_insensitively():
    store = InMemoryResourcesStore()
    service = ResourceService(InMemoryResourceRepository(store))

    def create(tag):
        try:
            service.create(_resource(tag))
            return "created"
        except ResourceConflict:
            return "duplicate"

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(create, ("ASSET-1", "asset-1")))
    assert sorted(outcomes) == ["created", "duplicate"]
    assert len(store.resources) == 1


def test_active_allocation_blocks_archive_and_availability_change():
    store = InMemoryResourcesStore()
    inventory = ResourceService(InMemoryResourceRepository(store))
    availability = AvailabilityService(InMemoryAvailabilityRepository(store))
    row = inventory.create(_resource())
    store.allocations[row.id] = SimpleNamespace(resourceId=row.id, status="Active")

    with pytest.raises(ResourceConflict):
        inventory.archive(row.id)
    with pytest.raises(ResourceConflict):
        availability.update(row.id, ResourceStatusUpdate(status="Under Maintenance"))
    assert store.resources[row.id].archivedAt is None
    assert store.resources[row.id].status == "Available"
    assert availability.history(row.id) == []
