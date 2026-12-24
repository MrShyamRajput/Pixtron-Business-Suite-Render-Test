from __future__ import annotations

from fastapi import FastAPI
from fastapi.testclient import TestClient

from inventory.router import ROUTES, create_inventory_router
from inventory.service import InventoryService
from settings.contracts import SettingsActor
from settings.audit import AuditService, InMemoryAuditSink


class AllowPolicy:
    async def authorize(self, actor, operation, *, tenant_id, resource_id=None):
        return bool(actor.tenant_id and actor.tenant_id == tenant_id)


class RecordingBackend:
    async def execute(self, operation, *, actor, tenant_id, resource_id=None, payload=None, query=None):
        return {
            "operation": operation,
            "tenant_id": tenant_id,
            "resource_id": resource_id,
            "payload": payload,
            "query": query,
        }


class NoopAudit:
    async def record_security_event(self, *, actor, operation, outcome):
        return None


def make_client(actor=None):
    service = InventoryService(backend=RecordingBackend(), policy=AllowPolicy(), audit=NoopAudit())
    app = FastAPI()
    app.include_router(create_inventory_router(service, actor_provider=lambda request: actor))
    return TestClient(app)


def test_inventory_exposes_only_the_canonical_route_methods():
    paths = make_client(SettingsActor("user-1", "tenant-1")).get("/openapi.json").json()["paths"]
    expected: dict[str, set[str]] = {}
    for method, path, _operation, _resource_id in ROUTES:
        expected.setdefault(path, set()).add(method.casefold())
    assert set(paths) == set(expected)
    for path, methods in expected.items():
        assert methods <= set(paths[path])
    product_queries = {param["name"] for param in paths["/api/v1/products"]["get"]["parameters"]}
    assert {"search", "q", "item_type", "category", "status", "sort_by", "sortBy", "sort_order", "sortDirection", "page", "page_size", "pageSize"} <= product_queries
    movement_queries = {param["name"] for param in paths["/api/v1/stock-movements"]["get"]["parameters"]}
    assert {"search", "source_type", "movement_type", "document_number", "remark", "from_date", "to_date", "sort_by", "sort_order", "page", "page_size"} <= movement_queries
    stock_summary_queries = {param["name"] for param in paths["/api/v1/stock-levels/summary"]["get"]["parameters"]}
    assert "warehouse_id" in stock_summary_queries


def test_postman_collection_paths_match_inventory_api_contract():
    import json
    import re
    from pathlib import Path

    root = Path(__file__).resolve().parents[3]
    collection = json.loads((root / "CRM modules/inventory/Inventory_M05.postman_collection.json").read_text())
    paths = make_client(SettingsActor("user-1", "tenant-1")).get("/openapi.json").json()["paths"]
    expected = {(method.upper(), path) for path, methods in paths.items() for method in methods}

    def flatten(items):
        for item in items:
            if "item" in item:
                yield from flatten(item["item"])
            else:
                yield item

    actual = []
    for item in flatten(collection["item"]):
        request = item["request"]
        url = request["url"].replace("{{baseUrl}}", "").split("?", 1)[0]
        url = re.sub(r"\{\{([^{}]+)\}\}", r"{\1}", url)
        actual.append((request["method"].upper(), url))

    def template_matches(candidate, template):
        pattern = re.sub(r"\{[^{}]+\}", r"[^/]+", template)
        return re.fullmatch(pattern, candidate) is not None

    mapped = set()
    for method, candidate in actual:
        exact_matches = {
            (expected_method, template)
            for expected_method, template in expected
            if expected_method == method and candidate == template
        }
        matches = exact_matches or {
            (expected_method, template)
            for expected_method, template in expected
            if expected_method == method and template_matches(candidate, template)
        }
        assert len(matches) == 1, f"Postman request does not map to one canonical route: {method} {candidate}"
        mapped.update(matches)
    assert mapped == expected


def test_request_delegates_authenticated_tenant_and_original_payload():
    actor = SettingsActor("user-1", "tenant-from-token")
    response = make_client(actor).post(
        "/api/v1/products",
        json={"client_payload": "preserved"},
    )
    assert response.status_code == 200
    assert response.json()["tenant_id"] == "tenant-from-token"
    assert response.json()["payload"] == {"client_payload": "preserved"}


def test_unauthenticated_inventory_calls_are_rejected():
    response = make_client().get("/api/v1/products")
    assert response.status_code == 401


def test_client_tenant_id_is_rejected_before_backend_call():
    response = make_client(SettingsActor("user-1", "tenant-1")).post(
        "/api/v1/products",
        json={"tenant_id": "tenant-2", "sku": "not-used"},
    )
    assert response.status_code == 422
    assert "tenant_id is derived" in response.text


def test_operation_lifecycle_is_written_to_shared_audit_service():
    sink = InMemoryAuditSink()
    service = InventoryService(
        backend=RecordingBackend(),
        policy=AllowPolicy(),
        audit=AuditService(sink),
    )
    app = FastAPI()
    app.include_router(
        create_inventory_router(
            service,
            actor_provider=lambda request: SettingsActor("user-1", "tenant-1"),
        )
    )
    response = TestClient(app).get("/api/v1/products")
    assert response.status_code == 200
    assert [event.event_type for event in sink.events] == [
        "operation.started",
        "operation.completed",
    ]
    assert all(event.module == "inventory" for event in sink.events)


def test_policy_denial_does_not_call_inventory_backend():
    class DenyPolicy:
        async def authorize(self, actor, operation, *, tenant_id, resource_id=None):
            return False

    class SpyBackend(RecordingBackend):
        calls = 0

        async def execute(self, *args, **kwargs):
            self.calls += 1
            return await super().execute(*args, **kwargs)

    backend = SpyBackend()
    service = InventoryService(backend=backend, policy=DenyPolicy(), audit=NoopAudit())
    app = FastAPI()
    app.include_router(create_inventory_router(service, actor_provider=lambda request: SettingsActor("user-1", "tenant-1")))
    response = TestClient(app).get("/api/v1/products")
    assert response.status_code == 403
    assert backend.calls == 0


def test_warehouse_scoped_read_passes_warehouse_scope_to_policy():
    class CapturePolicy:
        resource_id = None

        async def authorize(self, actor, operation, *, tenant_id, resource_id=None):
            self.resource_id = resource_id
            return True

    policy = CapturePolicy()
    service = InventoryService(backend=RecordingBackend(), policy=policy, audit=NoopAudit())
    app = FastAPI()
    app.include_router(
        create_inventory_router(
            service,
            actor_provider=lambda request: SettingsActor("user-1", "tenant-1"),
        )
    )
    response = TestClient(app).get("/api/v1/stock-levels/warehouses/warehouse-7")
    assert response.status_code == 200
    assert policy.resource_id == "warehouse-7"
