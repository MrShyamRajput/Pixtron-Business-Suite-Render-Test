from __future__ import annotations

from collections import defaultdict
from contextlib import contextmanager
from threading import RLock
from typing import Any
from uuid import UUID


class InMemoryResourcesStore:
    """Process-local, tenant-scoped storage shared only by Resources submodules."""

    def __init__(self) -> None:
        self.lock = RLock()
        self.resources: dict[UUID, Any] = {}
        self.allocations: dict[UUID, Any] = {}
        self.availability_events: dict[UUID, list[Any]] = defaultdict(list)


class InMemoryResourceRepository:
    def __init__(self, store: InMemoryResourcesStore) -> None:
        self.store = store
        self.lock = store.lock

    def get(self, resource_id: UUID):
        return self.store.resources.get(resource_id)

    def list(self):
        return list(self.store.resources.values())

    def add(self, resource):
        self.store.resources[resource.id] = resource
        return resource

    def save(self, resource):
        self.store.resources[resource.id] = resource
        return resource

    def asset_tag_exists(self, asset_tag: str, *, except_id: UUID | None = None) -> bool:
        return any(item.assetTag.casefold() == asset_tag.casefold() and item.id != except_id
                   for item in self.store.resources.values())

    def has_active_allocation(self, resource_id: UUID) -> bool:
        return any(item.resourceId == resource_id and item.status == "Active"
                   for item in self.store.allocations.values())


class InMemoryAvailabilityRepository:
    def __init__(self, store: InMemoryResourcesStore) -> None:
        self.store = store
        self.lock = store.lock

    def get_resource(self, resource_id: UUID):
        return self.store.resources.get(resource_id)

    def save_resource(self, resource):
        self.store.resources[resource.id] = resource

    def has_active_allocation(self, resource_id: UUID) -> bool:
        return any(item.resourceId == resource_id and item.status == "Active"
                   for item in self.store.allocations.values())

    def add_event(self, resource_id: UUID, event) -> None:
        self.store.availability_events[resource_id].append(event)

    def events(self, resource_id: UUID):
        return list(self.store.availability_events.get(resource_id, []))

    def save_status_with_event(self, resource, event) -> None:
        previous = self.store.resources[resource.id]
        events = self.store.availability_events[resource.id]
        try:
            events.append(event)
            self.store.resources[resource.id] = resource
        except Exception:
            self.store.resources[resource.id] = previous
            if events and events[-1] is event:
                events.pop()
            raise


class InMemoryAllocationRepository:
    def __init__(self, store: InMemoryResourcesStore) -> None:
        self.store = store
        self.lock = store.lock

    @contextmanager
    def transaction(self):
        with self.lock:
            resources = self.store.resources.copy()
            allocations = self.store.allocations.copy()
            events = {key: value.copy() for key, value in self.store.availability_events.items()}
            try:
                yield
            except Exception:
                self.store.resources = resources
                self.store.allocations = allocations
                self.store.availability_events = defaultdict(list, events)
                raise

    def get_resource(self, resource_id):
        return self.store.resources.get(resource_id)

    def save_resource(self, resource):
        self.store.resources[resource.id] = resource
        return resource

    def get(self, allocation_id):
        return self.store.allocations.get(allocation_id)

    def list(self):
        return list(self.store.allocations.values())

    def add(self, allocation):
        self.store.allocations[allocation.id] = allocation
        return allocation

    def save(self, allocation):
        self.store.allocations[allocation.id] = allocation
        return allocation

    def add_availability_event(self, resource_id, event) -> None:
        self.store.availability_events[resource_id].append(event)


class ResourcesRepository:
    """Tenant-keyed in-memory stores shared by inventory and availability."""

    def __init__(self) -> None:
        self._stores: dict[UUID, InMemoryResourcesStore] = {}
        self._lock = RLock()

    def for_tenant(self, tenant_id: UUID) -> InMemoryResourcesStore:
        with self._lock:
            return self._stores.setdefault(tenant_id, InMemoryResourcesStore())
