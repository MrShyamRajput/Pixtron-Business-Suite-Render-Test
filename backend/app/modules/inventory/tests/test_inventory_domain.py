from __future__ import annotations

import asyncio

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
    app.state.inventory_backend = backend
    app.include_router(
        create_inventory_router(
            service,
            actor_provider=lambda request: SettingsActor("local-user", "tenant-a"),
        )
    )
    return TestClient(app)


def create_product(client, sku="SKU-1"):
    response = client.post(
        "/api/v1/products",
        json={
            "sku": sku,
            "category": "Hardware",
            "unit": "each",
            "purchase_price": 10,
            "selling_price": 15,
            "tax_rate": 18,
        },
    )
    assert response.status_code == 200, response.text
    return response.json()["item"]


def create_warehouse(client, name):
    response = client.post(
        "/api/v1/warehouses",
        json={"name": name, "location": "Test location", "responsible_employee_id": "emp-1"},
    )
    assert response.status_code == 200, response.text
    return response.json()["item"]


def test_product_contract_validation_and_category_listing():
    client = make_client()
    assert client.post("/api/v1/products", json={"category": "Hardware"}).status_code == 422
    product = create_product(client)
    duplicate = client.post(
        "/api/v1/products",
        json={"sku": product["sku"], "category": "Hardware", "unit": "each", "purchase_price": 10, "selling_price": 15, "tax_rate": 18},
    )
    assert duplicate.status_code == 409
    assert "Hardware" in client.get("/api/v1/products/categories").json()["items"]


def test_stock_in_out_and_availability_projection():
    client = make_client()
    product = create_product(client)
    warehouse = create_warehouse(client, "Main")
    stock_in = client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 10},
    )
    assert stock_in.status_code == 200, stock_in.text
    stock_out = client.post(
        "/api/v1/stock-movements/stock-out",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 3},
    )
    assert stock_out.status_code == 200, stock_out.text
    availability = client.get(
        "/api/v1/stock-levels/availability",
        params={"product_id": product["id"], "warehouse_id": warehouse["id"]},
    )
    assert availability.status_code == 200
    assert availability.json()["items"][0]["on_hand_stock"] == 7
    assert availability.json()["items"][0]["available_stock"] == 7
    assert availability.json()["items"][0]["reserved_stock"] == 0


def test_stock_out_cannot_make_on_hand_negative():
    client = make_client()
    product = create_product(client)
    warehouse = create_warehouse(client, "Main")
    response = client.post(
        "/api/v1/stock-movements/stock-out",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 1},
    )
    assert response.status_code == 409


def test_multi_line_movement_is_atomic_when_one_line_is_invalid():
    client = make_client()
    product = create_product(client)
    warehouse = create_warehouse(client, "Main")
    response = client.post(
        "/api/v1/stock-movements/stock-in",
        json={
            "items": [
                {"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 4},
                {"product_id": "missing-product", "warehouse_id": warehouse["id"], "quantity": 8},
            ]
        },
    )
    assert response.status_code == 404
    availability = client.get(
        "/api/v1/stock-levels/availability",
        params={"product_id": product["id"], "warehouse_id": warehouse["id"]},
    ).json()["items"][0]
    assert availability["on_hand_stock"] == 0


def test_inactive_product_cannot_receive_or_issue_stock():
    client = make_client()
    product = create_product(client)
    warehouse = create_warehouse(client, "Main")
    status = client.patch(
        f"/api/v1/products/{product['id']}/status", json={"status": "inactive"}
    )
    assert status.status_code == 200
    movement = client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 1},
    )
    assert movement.status_code == 409


def test_idempotency_key_replay_does_not_double_post_stock():
    client = make_client()
    product = create_product(client)
    warehouse = create_warehouse(client, "Main")
    body = {
        "product_id": product["id"],
        "warehouse_id": warehouse["id"],
        "quantity": 5,
        "idempotency_key": "receipt-once",
    }
    first = client.post("/api/v1/stock-movements/stock-in", json=body)
    replay = client.post("/api/v1/stock-movements/stock-in", json=body)
    assert first.status_code == 200
    assert replay.status_code == 200
    assert replay.json()["replayed"] is True
    level = client.get(
        "/api/v1/stock-levels/availability",
        params={"product_id": product["id"], "warehouse_id": warehouse["id"]},
    ).json()["items"][0]
    assert level["on_hand_stock"] == 5
    changed = {**body, "quantity": 6}
    assert client.post("/api/v1/stock-movements/stock-in", json=changed).status_code == 409


def test_reserved_quantity_is_excluded_from_available_stock_and_stock_out():
    client = make_client()
    product = create_product(client)
    warehouse = create_warehouse(client, "Reserved stock")
    received = client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 5},
    )
    assert received.status_code == 200
    asyncio.run(
        client.app.state.inventory_backend.set_reserved_stock(
            tenant_id="tenant-a",
            product_id=product["id"],
            warehouse_id=warehouse["id"],
            quantity=4,
        )
    )
    too_much = client.post(
        "/api/v1/stock-movements/stock-out",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 2},
    )
    assert too_much.status_code == 409
    just_available = client.post(
        "/api/v1/stock-movements/stock-out",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 1},
    )
    assert just_available.status_code == 200
    level = client.get(
        "/api/v1/stock-levels/availability",
        params={"product_id": product["id"], "warehouse_id": warehouse["id"]},
    ).json()["items"][0]
    assert level["on_hand_stock"] == 4
    assert level["reserved_stock"] == 4
    assert level["available_stock"] == 0


def test_transfer_adjustment_return_and_warehouse_stock():
    client = make_client()
    product = create_product(client)
    source = create_warehouse(client, "Source")
    target = create_warehouse(client, "Target")
    assert client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": source["id"], "quantity": 8},
    ).status_code == 200
    transfer = client.post(
        "/api/v1/stock-movements/transfer",
        json={"product_id": product["id"], "source_warehouse_id": source["id"], "destination_warehouse_id": target["id"], "quantity": 5},
    )
    assert transfer.status_code == 200, transfer.text
    assert client.post(
        "/api/v1/stock-movements/adjustment",
        json={"product_id": product["id"], "warehouse_id": source["id"], "quantity_delta": -1},
    ).status_code == 200
    assert client.post(
        "/api/v1/stock-movements/returns",
        json={"product_id": product["id"], "warehouse_id": target["id"], "quantity": 2},
    ).status_code == 200
    source_stock = client.get(f"/api/v1/warehouses/{source['id']}/stock").json()["items"]
    target_stock = client.get(f"/api/v1/warehouses/{target['id']}/stock").json()["items"]
    assert next(row for row in source_stock if row["product_id"] == product["id"])["on_hand_stock"] == 2
    assert next(row for row in target_stock if row["product_id"] == product["id"])["on_hand_stock"] == 7


def test_threshold_low_stock_and_movement_cancel_reversal_history():
    client = make_client()
    product = create_product(client)
    warehouse = create_warehouse(client, "Main")
    movement = client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 4},
    ).json()["item"]
    levels = client.get("/api/v1/stock-levels").json()["items"]
    level = next(row for row in levels if row["product_id"] == product["id"] and row["warehouse_id"] == warehouse["id"])
    threshold = client.patch(
        f"/api/v1/stock-levels/{level['id']}/threshold", json={"minimum_stock": 5}
    )
    assert threshold.status_code == 200, threshold.text
    low = client.get("/api/v1/stock-levels/low-stock").json()["items"]
    assert any(row["id"] == level["id"] for row in low)

    cancelled = client.post(f"/api/v1/stock-movements/{movement['id']}/cancel")
    assert cancelled.status_code == 200, cancelled.text
    repeated_cancel = client.post(f"/api/v1/stock-movements/{movement['id']}/cancel")
    assert repeated_cancel.status_code == 409
    after = client.get(
        "/api/v1/stock-levels/availability",
        params={"product_id": product["id"], "warehouse_id": warehouse["id"]},
    ).json()["items"][0]
    assert after["on_hand_stock"] == 0
    history = client.get(f"/api/v1/stock-movements/{movement['id']}/history").json()["items"]
    assert [event["action"] for event in history] == ["created", "cancelled"]


def test_product_history_contains_before_and_after_snapshots():
    client = make_client()
    product = create_product(client)
    update = client.patch(f"/api/v1/products/{product['id']}", json={"selling_price": 19})
    assert update.status_code == 200
    events = client.get(f"/api/v1/products/{product['id']}/history").json()["items"]
    assert events[0]["after"]["sku"] == "SKU-1"
    assert events[1]["before"]["selling_price"] == 15
    assert events[1]["after"]["selling_price"] == 19
    status = client.patch(
        f"/api/v1/products/{product['id']}/status", json={"status": "inactive"}
    )
    assert status.status_code == 200
    status_event = client.get(f"/api/v1/products/{product['id']}/history").json()["items"][2]
    assert status_event["before"]["status"] == "active"
    assert status_event["after"]["status"] == "inactive"


def test_purchase_sales_and_projects_service_handoffs_post_inventory_movements():
    backend = InMemoryInventoryBackend()
    service = InventoryService(backend=backend, policy=AllowPolicy(), audit=NoopAudit())
    actor = SettingsActor("local-user", "tenant-a")

    async def scenario():
        product = await service.execute(
            "inventory.products.create",
            actor=actor,
            payload={"sku": "INTEGRATION-1", "category": "Hardware", "unit": "each", "purchase_price": 10, "selling_price": 15, "tax_rate": 18},
        )
        warehouse = await service.execute(
            "inventory.warehouses.create",
            actor=actor,
            payload={"name": "Integration warehouse"},
        )
        line = {"product_id": product["item"]["id"], "warehouse_id": warehouse["item"]["id"]}
        receipt = await service.receive_purchase_stock(
            actor=actor,
            purchase_order_id="PO-1",
            items=[{**line, "quantity": 8}],
            idempotency_key="receipt-1",
        )
        sale_issue = await service.fulfill_sales_stock(
            actor=actor,
            sales_order_id="SO-1",
            items=[{**line, "quantity": 3}],
        )
        project_issue = await service.consume_project_materials(
            actor=actor,
            project_id="PR-1",
            items=[{**line, "quantity": 2}],
        )
        available = await service.check_stock_availability(
            actor=actor,
            product_id=product["item"]["id"],
            warehouse_id=warehouse["item"]["id"],
        )
        return receipt, sale_issue, project_issue, available

    receipt, sale_issue, project_issue, available = asyncio.run(scenario())
    assert receipt["item"]["source_module"] == "purchase"
    assert receipt["item"]["source_type"] == "purchase"
    assert sale_issue["item"]["source_module"] == "sales"
    assert sale_issue["item"]["source_type"] == "invoice"
    assert project_issue["item"]["source_module"] == "projects"
    assert available["items"][0]["on_hand_stock"] == 3


def test_product_catalog_supports_services_tax_inclusive_prices_and_search_controls():
    client = make_client()
    product = client.post(
        "/api/v1/products",
        json={
            "sku": "CAM-01",
            "name": "Inspection Camera",
            "category": "Hardware",
            "unit": "each",
            "purchase_price": 100,
            "selling_price": 150,
            "tax_rate": 18,
            "item_type": "product",
            "image_reference": "products/camera.png",
        },
    )
    assert product.status_code == 200, product.text
    item = product.json()["item"]
    assert item["selling_price_with_tax"] == 177
    assert item["purchase_price_with_tax"] == 118
    assert item["image_reference"] == "products/camera.png"

    service = client.post(
        "/api/v1/products",
        json={
            "sku": "INSTALL-01",
            "name": "Installation Service",
            "category": "Services",
            "unit": "job",
            "purchase_price": 0,
            "selling_price": 200,
            "tax_rate": 18,
            "item_type": "service",
        },
    )
    assert service.status_code == 200, service.text
    assert service.json()["item"]["item_type"] == "service"

    response = client.get(
        "/api/v1/products",
        params={"search": "camera", "item_type": "product", "page": 1, "page_size": 1},
    )
    assert response.status_code == 200
    assert [row["id"] for row in response.json()["items"]] == [item["id"]]
    assert response.json()["pagination"]["total"] == 1
    services = client.get("/api/v1/products", params={"item_type": "service"})
    assert [row["item_type"] for row in services.json()["items"]] == ["service"]
    product_two = client.post(
        "/api/v1/products",
        json={"sku": "ZZ-02", "name": "Zeta Sensor", "category": "Hardware", "unit": "each", "purchase_price": 20, "selling_price": 30, "tax_rate": 0},
    ).json()["item"]
    sorted_page = client.get(
        "/api/v1/products",
        params={"item_type": "product", "sort_by": "name", "sort_order": "desc", "page": 1, "page_size": 1},
    ).json()
    assert sorted_page["items"][0]["id"] == product_two["id"]
    assert sorted_page["pagination"]["total"] == 2


def test_inventory_summary_reports_stock_counts_and_tax_inclusive_valuation():
    client = make_client()
    product = create_product(client)
    warehouse = create_warehouse(client, "Main")
    client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 5},
    )
    catalog_row = client.get("/api/v1/products", params={"search": product["sku"]}).json()["items"][0]
    assert catalog_row["available_quantity"] == 5
    level = client.get("/api/v1/stock-levels").json()["items"][0]
    client.patch(f"/api/v1/stock-levels/{level['id']}/threshold", json={"minimum_stock": 6})

    summary = client.get("/api/v1/inventory/summary")
    assert summary.status_code == 200, summary.text
    data = summary.json()["item"]
    assert data["low_stock_count"] == 1
    assert data["positive_stock_count"] == 1
    assert data["stock_value_sales_price"] == 88.5
    assert data["stock_value_purchase_price"] == 59


def test_services_are_excluded_from_stock_and_cannot_receive_inventory():
    client = make_client()
    service = client.post(
        "/api/v1/products",
        json={"sku": "SVC-1", "name": "Support", "category": "Service", "unit": "hour", "purchase_price": 0, "selling_price": 25, "tax_rate": 18, "item_type": "service"},
    ).json()["item"]
    warehouse = create_warehouse(client, "Main")
    movement = client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": service["id"], "warehouse_id": warehouse["id"], "quantity": 1},
    )
    assert movement.status_code == 409
    assert client.get("/api/v1/stock-levels").json()["items"] == []


def test_stocked_product_cannot_be_reclassified_as_a_service():
    client = make_client()
    product = create_product(client)
    warehouse = create_warehouse(client, "Main")
    client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 1},
    )
    response = client.patch(
        f"/api/v1/products/{product['id']}", json={"item_type": "service"}
    )
    assert response.status_code == 409


def test_movement_timeline_supports_source_document_remark_search_and_pagination():
    client = make_client()
    product = create_product(client)
    warehouse = create_warehouse(client, "Main")
    posted = client.post(
        "/api/v1/stock-movements/stock-in",
        json={
            "product_id": product["id"],
            "warehouse_id": warehouse["id"],
            "quantity": 4,
            "source_type": "opening_stock",
            "document_number": "OPEN-001",
            "remark": "Initial physical count",
        },
    )
    assert posted.status_code == 200, posted.text
    movement = posted.json()["item"]
    assert movement["source_type"] == "opening_stock"
    assert movement["document_number"] == "OPEN-001"
    assert movement["remark"] == "Initial physical count"
    client.post(
        "/api/v1/stock-movements/stock-in",
        json={"product_id": product["id"], "warehouse_id": warehouse["id"], "quantity": 2, "source_type": "purchase", "document_number": "PUR-002"},
    )

    result = client.get(
        "/api/v1/stock-movements",
        params={"search": "OPEN-001", "source_type": "opening_stock", "page": 1, "page_size": 1},
    )
    assert result.status_code == 200
    assert result.json()["pagination"]["total"] == 1
    assert result.json()["timeline_items"][0]["product_name"] == "SKU-1"
    assert result.json()["timeline_items"][0]["quantity"] == 4
    assert result.json()["timeline_items"][0]["remark"] == "Initial physical count"
    page = client.get("/api/v1/stock-movements", params={"page": 1, "page_size": 1}).json()
    assert page["pagination"]["total"] == 2
    assert len(page["timeline_items"]) == 1
