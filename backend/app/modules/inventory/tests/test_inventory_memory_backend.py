from __future__ import annotations

from fastapi import FastAPI
from fastapi.testclient import TestClient

from inventory.dev_backend import InMemoryInventoryBackend
from inventory.router import create_inventory_router
from inventory.service import InventoryService
from settings.contracts import SettingsActor


class AllowPolicy:
    async def authorize(self, actor, operation, *, tenant_id, resource_id=None):
        return actor.tenant_id == tenant_id


class NoopAudit:
    async def record_security_event(self, *, actor, operation, outcome):
        return None


def make_client():
    backend = InMemoryInventoryBackend()
    service = InventoryService(backend=backend, policy=AllowPolicy(), audit=NoopAudit())
    app = FastAPI()
    app.include_router(
        create_inventory_router(
            service,
            actor_provider=lambda request: SettingsActor("local-user", "tenant-a"),
        )
    )
    return TestClient(app)


def test_product_create_list_update_read_and_history_use_in_memory_state():
    client = make_client()
    created_response = client.post("/api/v1/products", json={"sku": "product-1", "category": "Test", "unit": "each", "purchase_price": 1, "selling_price": 2, "tax_rate": 0})
    assert created_response.status_code == 200
    created = created_response.json()["item"]
    product_id = created["id"]
    assert created["tenant_id"] == "tenant-a"

    listed = client.get("/api/v1/products").json()["items"]
    assert any(product["id"] == product_id for product in listed)

    updated_response = client.patch(
        f"/api/v1/products/{product_id}", json={"sku": "product-1-updated"}
    )
    assert updated_response.status_code == 200
    assert updated_response.json()["item"]["sku"] == "product-1-updated"

    detail = client.get(f"/api/v1/products/{product_id}").json()["item"]
    assert detail["sku"] == "product-1-updated"
    history = client.get(f"/api/v1/products/{product_id}/history").json()["items"]
    assert len(history) == 2


def test_stock_movement_is_recorded_without_claiming_stock_calculation():
    client = make_client()
    product = client.post("/api/v1/products", json={"sku": "movement-product", "category": "Test", "unit": "each", "purchase_price": 1, "selling_price": 2, "tax_rate": 0}).json()["item"]
    warehouse = client.post("/api/v1/warehouses", json={"name": "movement-warehouse"}).json()["item"]
    created = client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 4},
    )
    assert created.status_code == 200
    movement = created.json()["item"]
    assert movement["movement_type"] == "stock_in"

    listed = client.get("/api/v1/stock-movements").json()["items"]
    assert [item["id"] for item in listed] == [movement["id"]]

    levels = client.get("/api/v1/stock-levels").json()["items"]
    assert next(row for row in levels if row["product_id"] == product["id"])["on_hand_stock"] == 4


def test_generated_stock_level_allows_threshold_update():
    backend = InMemoryInventoryBackend()
    service = InventoryService(backend=backend, policy=AllowPolicy(), audit=NoopAudit())
    app = FastAPI()
    app.include_router(
        create_inventory_router(
            service,
            actor_provider=lambda request: SettingsActor("local-user", "tenant-a"),
        )
    )
    client = TestClient(app)
    product = client.post("/api/v1/products", json={"sku": "threshold-product", "category": "Test", "unit": "each", "purchase_price": 1, "selling_price": 2, "tax_rate": 0}).json()["item"]
    warehouse = client.post("/api/v1/warehouses", json={"name": "threshold-warehouse"}).json()["item"]
    level = next(row for row in client.get("/api/v1/stock-levels").json()["items"] if row["product_id"] == product["id"] and row["warehouse_id"] == warehouse["id"])
    response = client.patch(
        f"/api/v1/stock-levels/{level['id']}/threshold",
        json={"minimum_stock": 4},
    )
    assert response.status_code == 200
    assert response.json()["item"]["minimum_stock"] == 4
