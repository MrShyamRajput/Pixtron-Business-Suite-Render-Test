from app.main import app
from app.modules.auth.enums import UserRole
from app.modules.inventory.catalog import INVENTORY_ACTIONS
from app.modules.inventory.router import ROUTES
from test_hr_api import API, create_employee, hr_company, linked_actor
from test_rbac import tokens_for
from test_tenants import onboard, register, registration

pytest_plugins = ("test_tenants", "test_hr_api")


def inventory_module_id(client, platform):
    return next(
        row["id"] for row in client.get(API + "/module-registry", headers=platform).json()["data"]
        if row["code"] == "inventory"
    )


def enable_inventory(client, platform, plan_id):
    plan = next(
        row for row in client.get(API + "/subscription-plans", headers=platform).json()["data"]
        if row["id"] == str(plan_id)
    )
    module_id = inventory_module_id(client, platform)
    assert client.patch(
        f"{API}/subscription-plans/{plan_id}", headers=platform,
        json={"module_ids": [*plan["module_ids"], module_id]},
    ).status_code == 200
    return module_id


def test_inventory_host_auth_entitlement_grants_tenant_isolation_and_audit(hr_company, monkeypatch):
    client, platform, admin, tenant, plan_id = hr_company
    openapi = client.get("/openapi.json").json()["paths"]
    host_routes = {
        (method.upper(), path)
        for path, methods in openapi.items()
        for method in methods
    }
    assert {(method, path) for method, path, _, _ in ROUTES} <= host_routes
    assert len(INVENTORY_ACTIONS) == len(ROUTES) == 72

    service = app.state.settings_service
    inventory_definitions = [
        item for item in service.permissions.list() if item.module == "inventory"
    ]
    assert len(inventory_definitions) == len(INVENTORY_ACTIONS)
    admin_grants = service.grant_pairs(tenant, frozenset({UserRole.COMPANY_ADMIN}))
    assert all((item.id, next(iter(item.scopes))) in admin_grants for item in inventory_definitions)
    for role in (UserRole.HR, UserRole.MANAGER, UserRole.EMPLOYEE):
        grants = service.grant_pairs(tenant, frozenset({role}))
        assert not any(item.id == permission_id for item in inventory_definitions for permission_id, _ in grants)

    calls = []
    repository = app.state.inventory_repository
    original_execute = repository.execute

    async def observe_execute(*args, **kwargs):
        calls.append(args[0])
        return await original_execute(*args, **kwargs)

    monkeypatch.setattr(repository, "execute", observe_execute)
    assert client.get(API + "/products", headers=admin).status_code == 403
    assert calls == []  # Entitlement is checked before Inventory reads.
    module_id = enable_inventory(client, platform, plan_id)

    employee_id = create_employee(client, admin, "INV-HR-READ")
    hr_headers, _ = tokens_for(linked_actor(tenant, employee_id, UserRole.HR))
    assert client.get(API + "/products", headers=hr_headers).status_code == 403
    assert calls == []  # Missing grant is checked before repository access.

    product_response = client.post(API + "/products", headers=admin, json={
        "sku": "INV-HOST-001", "name": "Host inventory item", "category": "Hardware",
        "unit": "each", "purchase_price": 10, "selling_price": 15, "tax_rate": 18,
    })
    assert product_response.status_code == 200, product_response.text
    product = product_response.json()["item"]
    assert product["sku"] == "INV-HOST-001"
    assert client.get(API + "/products", headers=admin).json()["items"]
    calls_before_spoof = len(calls)
    spoofed = client.post(API + "/products", headers=admin, json={
        "sku": "INV-SPOOF-001", "category": "Hardware", "unit": "each",
        "purchase_price": 1, "selling_price": 2, "tax_rate": 0,
        "tenant_id": str(tenant),
    })
    assert spoofed.status_code == 422
    assert len(calls) == calls_before_spoof

    other_company = register(
        client, platform, registration(plan_id, "inventory-other-admin@example.com")
    )
    other_admin, _ = onboard(
        client, platform, other_company, "inventory-other-admin@example.com", check_replay=False
    )
    assert client.get(API + "/products", headers=other_admin).json()["items"] == []
    assert client.get(f"{API}/products/{product['id']}", headers=other_admin).status_code == 404

    events = client.get(API + "/audit/events?module=inventory&limit=100", headers=admin)
    assert events.status_code == 200
    audit_rows = events.json()["data"]
    assert any(
        event["action"] == "inventory.products.create" and event["outcome"] == "success"
        and event["resource_id"] == product["id"] for event in audit_rows
    )
    assert any(
        event["module"] == "inventory" and event["outcome"] == "failure"
        for event in audit_rows
    )
    assert all(event["tenant_id"] == str(tenant) for event in audit_rows)
    assert all(set(event["metadata"]) <= {"http_status", "affected_count"} for event in audit_rows)
    assert all("Host inventory item" not in str(event) for event in audit_rows)
    other_events = client.get(API + "/audit/events?module=inventory&limit=100", headers=other_admin)
    assert other_events.status_code == 200
    assert all(event["tenant_id"] != str(tenant) for event in other_events.json()["data"])

    # Current plan edits are observed on the next request without re-login.
    current = next(
        row for row in client.get(API + "/subscription-plans", headers=platform).json()["data"]
        if row["id"] == str(plan_id)
    )
    assert client.patch(
        f"{API}/subscription-plans/{plan_id}", headers=platform,
        json={"module_ids": [mid for mid in current["module_ids"] if mid != module_id]},
    ).status_code == 200
    assert client.get(API + "/products", headers=admin).status_code == 403
