from __future__ import annotations

from fastapi import FastAPI
from fastapi.testclient import TestClient

from inventory.dev_backend import InMemoryInventoryBackend
from inventory.router import create_inventory_router
from inventory.service import InventoryService
from settings.contracts import SettingsActor


class AllowPolicy:
    async def authorize(self, actor, operation, *, tenant_id, resource_id=None):
        return bool(actor and actor.tenant_id == tenant_id)


class NoopAudit:
    async def record_security_event(self, *, actor, operation, outcome):
        return None


def make_client():
    backend = InMemoryInventoryBackend()
    app = FastAPI()
    app.state.inventory_backend = backend
    service = InventoryService(backend=backend, policy=AllowPolicy(), audit=NoopAudit())
    app.include_router(
        create_inventory_router(
            service,
            actor_provider=lambda request: SettingsActor("ui-user", "ui-tenant"),
        )
    )
    return TestClient(app)


def create_hardware(client, *, sku="HW-01", name="Camera"):
    response = client.post(
        "/api/v1/inventory/hardware-products",
        json={
            "productName": name,
            "partNumber": "PART-01",
            "sku": sku,
            "category": "Cameras",
            "productType": "Good",
            "currency": "INR",
            "cost": 100,
            "price": 150,
            "unit": "Piece",
            "taxRate": 18,
            "minimumStock": 5,
            "contact": "support@example.test",
            "url": "https://example.test/camera",
            "description": "UI catalog record",
            "status": "Active",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["item"]


def create_warehouse(client, *, code="WH-01", name="Main"):
    response = client.post(
        "/api/v1/warehouses",
        json={
            "name": name,
            "code": code,
            "type": "Main Warehouse",
            "status": "Active",
            "address": "1 Main Road",
            "country": "India",
            "state": "Maharashtra",
            "city": "Pune",
            "pinCode": "411001",
            "contactPerson": "Store Lead",
            "contactNumber": "+910000000000",
            "email": "store@example.test",
        },
    )
    assert response.status_code in (200, 201), response.text
    return response.json()["item"]


def test_ui_hardware_and_software_catalog_contracts_are_distinct():
    client = make_client()
    hardware = create_hardware(client)
    assert hardware["productName"] == "Camera"
    assert hardware["partNumber"] == "PART-01"
    assert hardware["availableStock"] == 0
    assert hardware["currency"] == "INR"

    software = client.post(
        "/api/v1/inventory/software-products",
        json={
            "softwareName": "Inspectra",
            "productCode": "SW-001",
            "category": "OCR/OCV Inspection",
            "version": "2.0",
            "edition": "Professional",
            "currency": "USD",
            "cost": 10,
            "price": 25,
            "contact": "software@example.test",
            "status": "Active",
        },
    )
    assert software.status_code == 201, software.text
    software_item = software.json()["item"]
    assert software_item["productFamily"] == "software"
    assert software_item["softwareName"] == "Inspectra"
    assert software_item["version"] == "2.0"

    assert client.get("/api/v1/inventory/hardware-products").json()["items"][0]["id"] == hardware["id"]
    assert client.get("/api/v1/inventory/software-products").json()["items"][0]["id"] == software_item["id"]
    assert client.get("/api/v1/stock-levels").json()["items"] == []


def test_stock_level_summary_and_filters_use_available_stock_and_ui_statuses():
    client = make_client()
    product = create_hardware(client)
    warehouse = create_warehouse(client)
    client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 5},
    )
    reservation = client.post(
        "/api/v1/inventory/reservations",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 4, "related_module": "sales", "reference_id": "SO-1"},
    )
    assert reservation.status_code == 201, reservation.text
    summary = client.get("/api/v1/stock-levels/summary").json()["item"]
    assert summary["total_products"] == 1
    assert summary["low_stock"] == 1
    assert summary["totalProducts"] == 1
    rows = client.get(
        "/api/v1/stock-levels",
        params={"warehouse_id": warehouse["id"], "stock_status": "low_stock", "page_size": 5},
    ).json()
    assert rows["items"][0]["available_stock"] == 1
    assert rows["items"][0]["stock_status"] == "Low Stock"


def test_transfer_dispatch_partial_receipt_and_cancel_are_audited():
    client = make_client()
    product = create_hardware(client)
    source = create_warehouse(client, code="WH-1", name="Source")
    destination = create_warehouse(client, code="WH-2", name="Destination")
    client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": source["id"], "quantity": 10},
    )
    created = client.post(
        "/api/v1/inventory/transfers",
        json={"source_warehouse_id": source["id"], "destination_warehouse_id": destination["id"], "transfer_date": "2026-12-15", "notes": "UI transfer", "items": [{"product_id": product["id"], "quantity": 8}]},
    )
    assert created.status_code == 201, created.text
    transfer = created.json()["item"]
    assert transfer["status"] == "in_transit"
    received = client.post(
        f"/api/v1/inventory/transfers/{transfer['id']}/receive",
        json={"items": [{"product_id": product["id"], "quantity": 5}]},
    )
    assert received.status_code == 200, received.text
    assert received.json()["item"]["status"] == "partially_received"
    assert received.json()["item"]["items"][0]["receivedQty"] == 5
    cancelled = client.post(f"/api/v1/inventory/transfers/{transfer['id']}/cancel", json={"reason": "Remaining quantity returned"})
    assert cancelled.status_code == 200, cancelled.text
    assert cancelled.json()["item"]["status"] == "cancelled"
    source_stock = client.get(f"/api/v1/warehouses/{source['id']}/stock").json()["items"][0]
    destination_stock = client.get(f"/api/v1/warehouses/{destination['id']}/stock").json()["items"][0]
    assert source_stock["physical_quantity"] == 5
    assert destination_stock["physical_quantity"] == 5


def test_transfer_receipt_idempotency_prevents_duplicate_stock_on_retry():
    client = make_client()
    product = create_hardware(client)
    source = create_warehouse(client, code="WH-IDEM-S", name="Idempotent Source")
    destination = create_warehouse(client, code="WH-IDEM-D", name="Idempotent Destination")
    client.post("/api/v1/stock-movements/stock-in", json={
        "product_id": product["id"], "warehouse_id": source["id"], "quantity": 5})
    transfer = client.post("/api/v1/inventory/transfers", json={
        "source_warehouse_id": source["id"], "destination_warehouse_id": destination["id"],
        "items": [{"product_id": product["id"], "quantity": 5}],
    }).json()["item"]
    receipt = {"items": [{"product_id": product["id"], "quantity": 2}],
               "idempotency_key": "logistics-transfer-receipt-once"}
    first = client.post(f"/api/v1/inventory/transfers/{transfer['id']}/receive", json=receipt)
    replay = client.post(f"/api/v1/inventory/transfers/{transfer['id']}/receive", json=receipt)
    assert first.status_code == 200, first.text
    assert replay.status_code == 200, replay.text
    assert replay.json().get("replayed") is True
    destination_stock = client.get(f"/api/v1/warehouses/{destination['id']}/stock").json()["items"][0]
    assert destination_stock["physical_quantity"] == 2


def test_physical_count_adjustment_accepts_zero_and_records_reason_and_snapshots():
    client = make_client()
    product = create_hardware(client)
    warehouse = create_warehouse(client)
    client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 3},
    )
    adjustment = client.post(
        "/api/v1/inventory/stock-adjustments",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "actual_quantity": 0, "reason": "Physical count found no stock"},
    )
    assert adjustment.status_code == 201, adjustment.text
    assert adjustment.json()["item"]["quantity_delta"] == -3
    assert adjustment.json()["item"]["previous_stock"] == 3
    assert adjustment.json()["item"]["updated_stock"] == 0
    assert adjustment.json()["item"]["reason"] == "Physical count found no stock"


def test_warehouse_delete_and_deactivation_are_blocked_while_stock_remains():
    client = make_client()
    product = create_hardware(client)
    warehouse = create_warehouse(client)
    client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 1},
    )
    deactivated = client.patch(f"/api/v1/warehouses/{warehouse['id']}/status", json={"status": "inactive"})
    assert deactivated.status_code == 409
    deleted = client.delete(f"/api/v1/warehouses/{warehouse['id']}")
    assert deleted.status_code == 409


def test_movement_summary_and_rows_include_actor_warehouse_and_balance_impact():
    client = make_client()
    product = create_hardware(client)
    warehouse = create_warehouse(client)
    movement = client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 3, "document_number": "PUR-01", "remark": "Goods received"},
    )
    assert movement.status_code == 200, movement.text
    row = client.get("/api/v1/stock-movements").json()["timeline_items"][0]
    assert row["warehouse_id"] == warehouse["id"]
    assert row["previous_stock"] == 0
    assert row["updated_stock"] == 3
    assert row["created_by"] == "ui-user"
    assert row["movementId"] == row["movement_id"]
    summary = client.get("/api/v1/stock-movements/summary").json()["item"]
    assert summary["total_movements"] == 1
    assert summary["stock_in"] == 1


def test_ui_minimum_stock_updates_product_threshold_without_movement():
    client = make_client()
    product = create_hardware(client)
    create_warehouse(client)
    before = client.get("/api/v1/stock-movements").json()["items"]
    response = client.patch(
        f"/api/v1/inventory/hardware-products/{product['id']}/minimum-stock",
        json={"minimumStock": 7},
    )
    assert response.status_code == 200, response.text
    assert response.json()["item"]["minimumStock"] == 7
    assert client.get("/api/v1/stock-movements").json()["items"] == before
    assert client.get("/api/v1/stock-levels").json()["items"][0]["minimum_stock"] == 7


def test_releasing_reservation_restores_available_stock_and_writes_ledger_events():
    client = make_client()
    product = create_hardware(client)
    warehouse = create_warehouse(client)
    client.post("/api/v1/stock-movements/stock-in", json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 4})
    created = client.post("/api/v1/inventory/reservations", json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 2, "related_module": "sales", "reference_id": "SO-2"})
    assert created.status_code == 201
    reservation_id = created.json()["item"]["id"]
    assert client.get("/api/v1/stock-levels/availability", params={"product_id": product["id"], "warehouse_id": warehouse["id"]}).json()["items"][0]["available_stock"] == 2
    released = client.post(f"/api/v1/inventory/reservations/{reservation_id}/release", json={})
    assert released.status_code == 200
    assert client.get("/api/v1/stock-levels/availability", params={"product_id": product["id"], "warehouse_id": warehouse["id"]}).json()["items"][0]["available_stock"] == 4
    labels = {row["event_type"] for row in client.get("/api/v1/stock-movements").json()["timeline_items"]}
    assert {"Stock Reserved", "Stock Released"} <= labels


def test_transfer_idempotency_prevents_duplicate_dispatch():
    client = make_client()
    product = create_hardware(client)
    source = create_warehouse(client, code="IDEM-1")
    destination = create_warehouse(client, code="IDEM-2")
    client.post("/api/v1/stock-movements/stock-in", json={"product_id": product["id"], "warehouse_id": source["id"], "quantity": 5})
    payload = {"source_warehouse_id": source["id"], "destination_warehouse_id": destination["id"], "items": [{"product_id": product["id"], "quantity": 3}], "idempotency_key": "transfer-once"}
    first = client.post("/api/v1/inventory/transfers", json=payload)
    replay = client.post("/api/v1/inventory/transfers", json=payload)
    assert first.status_code == 201
    assert replay.status_code == 201
    assert replay.json()["replayed"] is True
    assert replay.json()["item"]["id"] == first.json()["item"]["id"]
    source_stock = client.get(f"/api/v1/warehouses/{source['id']}/stock").json()["items"][0]
    assert source_stock["physical_quantity"] == 2
