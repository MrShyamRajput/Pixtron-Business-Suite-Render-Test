from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest
from fastapi import APIRouter, Depends
from fastapi.testclient import TestClient

from app.main import app
from app.modules.subscriptions.dependencies import require_module_access
from test_password_api import login_test_admin
from test_tenants import AUTH, COMPANIES, PLANS, onboard, register, registration


REGISTRY = "/api/v1/module-registry"
ENTITLEMENTS = "/api/v1/subscriptions/me/modules"
REPORTS_TEST = "/__test__/reports"


@pytest.fixture
def platform(monkeypatch):
    routes = APIRouter()

    @routes.get(REPORTS_TEST, dependencies=[Depends(require_module_access("reports"))])
    def allowed_report():
        return {"success": True}

    monkeypatch.setattr(app.router, "routes", [*app.router.routes, *routes.routes])
    with TestClient(app) as client:
        yield client, login_test_admin(client)


def make_module(client, admin, code, name):
    response = client.post(REGISTRY, headers=admin, json={"code": code, "name": name})
    assert response.status_code == 201
    return response.json()["data"]


def make_plan(client, admin, **fields):
    response = client.post(PLANS, headers=admin, json=fields)
    assert response.status_code == 201
    return response.json()["data"]


def test_registry_plan_validation_and_audit(platform):
    client, admin = platform
    reports = make_module(client, admin, "REPORTS", "Reports")
    assert reports["code"] == "reports"
    registered = client.get(REGISTRY, headers=admin).json()["data"]
    assert reports in registered
    assert {item["code"] for item in registered} == {
        "crm", "hr", "resources", "planning", "projects", "inventory", "reports",
    }
    assert client.post(REGISTRY, headers=admin, json={"code": "crm", "name": "CRM"}).status_code == 409
    assert client.post(
        REGISTRY, headers=admin, json={"code": "reports", "name": "Another name"},
    ).status_code == 409
    assert client.post(
        REGISTRY, headers=admin, json={"code": "other", "name": "reports"},
    ).status_code == 409
    assert client.get(REGISTRY).status_code == 401

    plan = make_plan(client, admin, name="Basic")
    assert plan == {
        "id": plan["id"], "name": "Basic", "price": None, "billing_cycle": None, "module_ids": [],
    }

    for invalid in (
        {"price": "-0.01"}, {"price": "NaN"},
        {"module_ids": [str(uuid4())]}, {"module_ids": [reports["id"], reports["id"]]},
        {"name": None},
    ):
        assert client.patch(f"{PLANS}/{plan['id']}", headers=admin, json=invalid).status_code == 422
        assert client.get(PLANS, headers=admin).json()["data"] == [plan]

    for invalid in (
        {"price": "-1"}, {"module_ids": ["invalid-uuid"]}, {"module_ids": [str(uuid4())]},
        {"module_ids": [reports["id"], reports["id"]]},
    ):
        response = client.post(PLANS, headers=admin, json={"name": "Invalid", **invalid})
        assert response.status_code == 422

    missing = client.patch(f"{PLANS}/{uuid4()}", headers=admin, json={"name": "missing"})
    assert missing.status_code == 404
    updated = client.patch(
        f"{PLANS}/{plan['id']}", headers=admin,
        json={"price": "49.95", "billing_cycle": "monthly", "module_ids": [reports["id"]]},
    )
    assert updated.status_code == 200
    assert updated.json()["data"] == {
        **plan, "price": "49.95", "billing_cycle": "monthly", "module_ids": [reports["id"]],
    }

    target = UUID(plan["id"])
    events = app.state.audit_service.list_events(None)
    assert any(
        event.action == "subscription.create_subscription_plan"
        and event.outcome == "success" and event.target_id == target and event.actor_id
        for event in events
    )
    outcomes = {
        event.outcome for event in events
        if event.action == "subscription.update_subscription_plan" and event.target_id == target
    }
    assert outcomes == {"success", "failure"}


def test_plan_updates_reach_all_subscribers_without_relogin(platform):
    client, platform_admin = platform
    reports = make_module(client, platform_admin, "reports", "Reports")
    inventory = next(
        item for item in client.get(REGISTRY, headers=platform_admin).json()["data"]
        if item["code"] == "inventory"
    )
    shared_plan = make_plan(
        client, platform_admin, name="Reports plan", price="0.00", billing_cycle="monthly",
        module_ids=[reports["id"]],
    )
    other_plan = make_plan(
        client, platform_admin, name="Inventory plan", module_ids=[inventory["id"]],
    )
    subscribers = []
    for email, plan in (
        ("first-admin@example.com", shared_plan),
        ("second-admin@example.com", shared_plan),
        ("third-admin@example.com", other_plan),
    ):
        company = register(client, platform_admin, registration(plan["id"], email))
        headers, refresh = onboard(client, platform_admin, company, email, check_replay=False)
        subscription = client.get(company, headers=headers).json()["data"]["subscription"]
        subscribers.append((company, headers, refresh, subscription))

    for _, headers, _, _ in subscribers[:2]:
        assert client.get(ENTITLEMENTS, headers=headers).json()["data"] == [reports]
        assert client.get(REPORTS_TEST, headers=headers).status_code == 200
        assert client.get(REGISTRY, headers=headers).status_code == 403
        assert client.patch(f"{PLANS}/{shared_plan['id']}", headers=headers, json={}).status_code == 403

    _, other, _, _ = subscribers[2]
    assert client.get(ENTITLEMENTS, headers=other).json()["data"] == [inventory]
    assert client.get(REPORTS_TEST, headers=other).status_code == 403
    assert client.get(ENTITLEMENTS, headers=platform_admin).status_code == 403
    assert client.get(REPORTS_TEST).status_code == 401

    response = client.patch(
        f"{PLANS}/{shared_plan['id']}", headers=platform_admin,
        json={"module_ids": [inventory["id"]]},
    )
    assert response.status_code == 200

    for company, headers, _, original in subscribers[:2]:
        assert client.get(ENTITLEMENTS, headers=headers).json()["data"] == [inventory]
        assert client.get(REPORTS_TEST, headers=headers).status_code == 403
        assert client.get(f"{AUTH}/me", headers=headers).status_code == 200
        assert client.get(company, headers=headers).json()["data"]["subscription"] == original

    assert client.get(ENTITLEMENTS, headers=other).json()["data"] == [inventory]
    cleared = client.patch(f"{PLANS}/{other_plan['id']}", headers=platform_admin, json={"module_ids": []})
    assert cleared.status_code == 200
    assert client.get(ENTITLEMENTS, headers=other).json()["data"] == []
    assert client.get(f"{AUTH}/me", headers=other).status_code == 200

    company, headers, refresh, original = subscribers[0]
    past = str(datetime.now(UTC).date() - timedelta(days=1))
    expired = {**original, "start_date": past, "expiry_date": past}
    assert client.put(f"{company}/subscription", headers=platform_admin, json=expired).status_code == 200
    assert client.get(ENTITLEMENTS, headers=headers).status_code == 401
    assert client.get(REPORTS_TEST, headers=headers).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    assert client.put(f"{company}/subscription", headers=platform_admin, json=original).status_code == 200
    assert client.get(ENTITLEMENTS, headers=headers).json()["data"] == [inventory]
