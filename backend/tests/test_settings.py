from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.modules.auth.models import User
from app.modules.hr.catalog import HR_SCOPES
from app.modules.resources.catalog import RESOURCE_ACTIONS
from app.modules.crm.catalog import CRM_ACTIONS
from app.modules.planning.catalog import PLANNING_ACTIONS
from app.modules.projects.catalog import PROJECT_ACTIONS
from app.modules.inventory.catalog import INVENTORY_ACTIONS
from app.modules.settings.models import DataScope, PermissionDefinition
from app.modules.settings.repositories import InMemoryPermissionRegistry
from test_password_api import login_test_admin
from test_tenants import PLANS, onboard, register, registration


ROLES = "/api/v1/settings/roles"
PERMISSIONS = "/api/v1/settings/permissions"


def test_permission_registry_is_system_managed_and_keys_are_unique():
    registry = InMemoryPermissionRegistry()
    definition = PermissionDefinition(
        module=" Example ", feature="Record", action="Read", scopes=frozenset(DataScope),
    )
    registry.register(definition)
    registered = registry.list()[0]
    assert registered.key == ("example", "record", "read")
    assert registered.scopes == frozenset(DataScope)
    with pytest.raises(ValueError):
        registry.register(PermissionDefinition(
            module="example", feature="record", action="read", scopes=frozenset({DataScope.OWN}),
        ))
    with pytest.raises(ValueError):
        registry.register(PermissionDefinition(
            id=definition.id, module="example", feature="record", action="write",
            scopes=frozenset({DataScope.COMPANY}),
        ))


def test_settings_custom_role_lifecycle_is_tenant_scoped_and_audited():
    with TestClient(app) as client:
        platform = login_test_admin(client)
        plan = client.post(PLANS, headers=platform, json={"name": "Basic"}).json()["data"]["id"]
        first = register(client, platform, registration(plan, "first-admin@example.com"))
        second = register(client, platform, registration(plan, "second-admin@example.com"))
        first_admin, _ = onboard(client, platform, first, "first-admin@example.com")
        second_admin, _ = onboard(client, platform, second, "second-admin@example.com")

        assert client.get(ROLES).status_code == 401
        assert client.post(ROLES, headers=platform, json={"name": "Denied"}).status_code == 403
        catalog = client.get(PERMISSIONS, headers=first_admin).json()["data"]
        assert {entry["module"] for entry in catalog if entry["protected"]} == {
            "settings", "company", "subscription",
        }
        assert {(entry["module"], entry["feature"], entry["action"]) for entry in catalog
                if not entry["protected"]} == {("audit", "event", "read")} | {
                    ("hr", feature, action) for feature, action in HR_SCOPES
                } | {
                    ("resources", feature, action) for feature, action in RESOURCE_ACTIONS
                } | {
                    ("crm", feature, action) for feature, action in CRM_ACTIONS
                } | {
                    ("planning", feature, action) for feature, action in PLANNING_ACTIONS
                } | {
                    ("projects", feature, action) for feature, action in PROJECT_ACTIONS
                } | {
                    ("inventory", feature, action) for feature, action in INVENTORY_ACTIONS
                }
        assert client.post(PERMISSIONS, headers=first_admin, json={}).status_code == 405
        roles = client.get(ROLES, headers=first_admin).json()["data"]
        other_roles = client.get(ROLES, headers=second_admin).json()["data"]
        assert {role["code"] for role in roles} == {"company_admin", "hr", "manager", "employee"}
        assert all(role["protected"] for role in roles)
        assert not ({role["id"] for role in roles} & {role["id"] for role in other_roles})
        assert client.delete(f"{ROLES}/{roles[0]['id']}", headers=first_admin).status_code == 409
        assert client.post(ROLES, headers=first_admin, json={"name": "super admin"}).status_code == 409
        assert client.post(
            ROLES, headers=first_admin, json={"name": "Attempt", "tenant_id": str(uuid4())},
        ).status_code == 422

        created = client.post(ROLES, headers=first_admin, json={"name": "Operations"})
        assert created.status_code == 201
        role = created.json()["data"]
        path = f"{ROLES}/{role['id']}"
        assert client.get(path, headers=second_admin).status_code == 404
        assert client.patch(path, headers=second_admin, json={"name": "Denied"}).status_code == 404
        assert client.delete(path, headers=second_admin).status_code == 404
        renamed = client.patch(path, headers=first_admin, json={"name": "Operations Lead"})
        assert renamed.status_code == 200
        assert renamed.json()["data"]["code"] == role["code"]

        tenant_id = UUID(role["tenant_id"])
        app.state.user_repository.create(User(
            name="Assigned", email="assigned-role@example.com", tenant_id=tenant_id, role=role["code"],
        ))
        assert client.delete(path, headers=first_admin).status_code == 409
        assert client.get(path, headers=first_admin).status_code == 200

        disposable = client.post(ROLES, headers=first_admin, json={"name": "Disposable"}).json()["data"]
        disposable_path = f"{ROLES}/{disposable['id']}"
        assert client.delete(disposable_path, headers=first_admin).status_code == 200
        assert client.get(disposable_path, headers=first_admin).status_code == 404

        target = UUID(role["id"])
        events = app.state.audit_service.list_events(tenant_id)
        assert {
            (event.action, event.outcome) for event in events if event.target_id == target
        } >= {
            ("settings.create_role", "success"),
            ("settings.rename_role", "success"),
            ("settings.delete_role", "failure"),
        }
