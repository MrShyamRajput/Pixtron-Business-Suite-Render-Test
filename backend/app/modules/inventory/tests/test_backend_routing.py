from __future__ import annotations

import asyncio

import pytest
from fastapi import HTTPException

from inventory.backend_routing import (
    InventoryDatabaseUnavailable,
    PrimaryWithMemoryFallback,
)
from inventory.dev_backend import InMemoryInventoryBackend
from settings.contracts import SettingsActor


class DownPrimary:
    async def execute(self, *args, **kwargs):
        raise InventoryDatabaseUnavailable("database connection refused")


class HealthyPrimary:
    async def execute(self, operation, **kwargs):
        return {"storage_mode": "postgresql", "operation": operation}


def test_reachable_postgres_is_always_preferred():
    backend = PrimaryWithMemoryFallback(
        primary=HealthyPrimary(),
        memory=InMemoryInventoryBackend(),
        fallback_writes=True,
    )
    result = asyncio.run(
        backend.execute(
            "inventory.products.list",
            actor=SettingsActor("u1", "t1"),
            tenant_id="t1",
        )
    )
    assert result["storage_mode"] == "postgresql"


def test_unavailable_postgres_can_fallback_to_memory_for_reads():
    backend = PrimaryWithMemoryFallback(
        primary=DownPrimary(), memory=InMemoryInventoryBackend()
    )
    result = asyncio.run(
        backend.execute(
            "inventory.products.list",
            actor=SettingsActor("u1", "t1"),
            tenant_id="t1",
        )
    )
    assert result["storage_mode"] == "in_memory_fallback"
    assert result["mode"] == "in_memory_smoke"


def test_unavailable_postgres_does_not_silently_accept_production_writes():
    backend = PrimaryWithMemoryFallback(
        primary=DownPrimary(),
        memory=InMemoryInventoryBackend(),
        fallback_writes=False,
    )
    with pytest.raises(HTTPException) as error:
        asyncio.run(
            backend.execute(
                "inventory.products.create",
                actor=SettingsActor("u1", "t1"),
                tenant_id="t1",
                payload={"sku": "SKU-1", "category": "Test", "unit": "each", "purchase_price": 1, "selling_price": 2, "tax_rate": 0},
            )
        )
    assert error.value.status_code == 503


def test_dev_mode_can_explicitly_fallback_writes_to_temporary_memory():
    backend = PrimaryWithMemoryFallback(
        primary=DownPrimary(),
        memory=InMemoryInventoryBackend(),
        fallback_writes=True,
    )
    result = asyncio.run(
        backend.execute(
            "inventory.products.create",
            actor=SettingsActor("u1", "t1"),
            tenant_id="t1",
            payload={"sku": "SKU-1", "category": "Test", "unit": "each", "purchase_price": 1, "selling_price": 2, "tax_rate": 0},
        )
    )
    assert result["storage_mode"] == "in_memory_fallback"
    assert result["item"]["sku"] == "SKU-1"
