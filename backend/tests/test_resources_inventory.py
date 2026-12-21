from app.modules.auth.enums import UserRole
from test_hr_api import API, create_employee, created, hr_company, linked_actor
from test_rbac import tokens_for
from test_tenants import PLANS, onboard, platform, register, registration


RESOURCES = API + "/resources"


def enable_resources(client, platform_headers, plan):
    module_id = next(row["id"] for row in client.get(API + "/module-registry", headers=platform_headers).json()["data"]
                     if row["code"] == "resources")
    existing = next(row["module_ids"] for row in
                    client.get(PLANS, headers=platform_headers).json()["data"] if row["id"] == plan)
    assert client.patch(f"{PLANS}/{plan}", headers=platform_headers,
                        json={"module_ids": [*existing, module_id]}).status_code == 200
    return module_id


def resource_body(tag="TEST-001"):
    return {"assetTag": tag, "name": "Disposable laptop", "category": "Laptop",
            "purchaseDate": "2026-01-01", "warrantyEndDate": "2027-01-01",
            "notes": "Private asset note"}


def test_inventory_grants_entitlement_isolation_and_central_audit(hr_company):
    client, platform_headers, admin, tenant, plan = hr_company
    module_id = enable_resources(client, platform_headers, plan)
    employee_id = create_employee(client, admin, "RES-HR")
    hr, _ = tokens_for(linked_actor(tenant, employee_id, UserRole.HR))
    ordinary_id = create_employee(client, admin, "RES-EMP")
    manager_id = create_employee(client, admin, "RES-MAN")
    employee, _ = tokens_for(linked_actor(tenant, ordinary_id, UserRole.EMPLOYEE))
    manager, _ = tokens_for(linked_actor(tenant, manager_id, UserRole.MANAGER))

    assert client.get(RESOURCES, headers=admin).json()["data"]["total"] == 0
    created_row = client.post(RESOURCES, headers=admin, json=resource_body())
    assert created_row.status_code == 201
    resource_id = created_row.json()["data"]["id"]
    assert client.get(RESOURCES + "?limit=1", headers=hr).json()["data"]["total"] == 1
    assert client.get(f"{RESOURCES}/{resource_id}", headers=hr).status_code == 200
    assert client.get(f"{RESOURCES}/{resource_id}/availability", headers=hr).status_code == 200
    assert client.post(RESOURCES, headers=hr, json=resource_body("HR-BLOCKED")).status_code == 403
    assert client.get(RESOURCES + "?limit=1", headers=employee).status_code == 403
    assert client.get(RESOURCES + "?limit=1", headers=manager).status_code == 403
    assert client.get(RESOURCES, headers=platform_headers).status_code == 403
    assert client.post(RESOURCES, headers=admin, json=resource_body("test-001")).status_code == 409
    assert client.patch(f"{RESOURCES}/{resource_id}", headers=admin,
                        json={"assetTag": None}).status_code == 422

    other = register(client, platform_headers, registration(plan, "resources-other@example.com"))
    other_admin, _ = onboard(client, platform_headers, other, "resources-other@example.com", check_replay=False)
    assert client.get(RESOURCES, headers=other_admin).json()["data"]["total"] == 0
    assert client.get(f"{RESOURCES}/{resource_id}", headers=other_admin).status_code == 404
    assert client.patch(f"{RESOURCES}/{resource_id}", headers=other_admin,
                        json={"name": "Foreign edit"}).status_code == 404
    other_events = client.get(API + "/audit/events?module=resources", headers=other_admin).json()["data"]
    assert all(event["tenant_id"] == other.removeprefix(API + "/companies/")
               for event in other_events)
    assert all(event["outcome"] == "failure" for event in other_events)
    audit = client.get(API + "/audit/events?module=resources&limit=100", headers=admin)
    assert audit.status_code == 200
    events = audit.json()["data"]
    assert {(event["action"], event["outcome"]) for event in events} >= {
        ("resources.create_resource", "success"), ("resources.create_resource", "failure"),
        ("resources.update_resource", "failure"),
    }
    assert all(event["tenant_id"] == str(tenant) for event in events)
    assert all(set(event["metadata"]) <= {"http_status"} for event in events)
    assert all("Private asset note" not in str(event) for event in events)

    assert client.patch(f"{PLANS}/{plan}", headers=platform_headers,
                        json={"module_ids": [mid for mid in existing_modules(client, platform_headers, plan)
                                             if mid != module_id]}).status_code == 200
    assert client.get(RESOURCES, headers=admin).status_code == 403
    assert client.get(RESOURCES, headers=hr).status_code == 403


def existing_modules(client, platform_headers, plan):
    return next(row["module_ids"] for row in
                client.get(PLANS, headers=platform_headers).json()["data"] if row["id"] == plan)


def test_availability_lifecycle_validation_and_audit(hr_company):
    client, platform_headers, admin, tenant, plan = hr_company
    enable_resources(client, platform_headers, plan)
    resource_id = created(client.post(RESOURCES, headers=admin, json=resource_body("AVAILABLE-1")))
    url = f"{RESOURCES}/{resource_id}"
    assert client.patch(url, headers=admin, json={"assetTag": None}).status_code == 422
    assert client.patch(url, headers=admin, json={
        "purchaseDate": "2028-01-01",
    }).status_code == 422
    assert client.get(url, headers=admin).json()["data"]["name"] == "Disposable laptop"
    assert client.patch(url, headers=admin, json={"name": "Updated laptop"}).status_code == 200

    availability = url + "/availability"
    assert client.patch(availability, headers=admin, json={
        "status": "Allocated", "reason": "Invalid transition",
    }).status_code == 422
    changed = client.patch(availability, headers=admin, json={
        "status": "Under Maintenance", "reason": "Private maintenance note",
    })
    assert changed.status_code == 200
    assert changed.json()["data"]["isAvailable"] is False
    history = client.get(availability + "/history", headers=admin)
    assert history.status_code == 200 and len(history.json()["data"]) == 1
    assert client.patch(availability, headers=admin, json={"status": "Available"}).status_code == 200
    assert client.delete(url, headers=admin).status_code == 200
    assert client.get(url, headers=admin).status_code == 404
    assert client.get(RESOURCES + "?includeArchived=true", headers=admin).json()["data"]["total"] == 1
    events = client.get(API + "/audit/events?module=resources&limit=100", headers=admin).json()["data"]
    assert {("resources.update_availability", "success"),
            ("resources.update_availability", "failure"),
            ("resources.archive_resource", "success")} <= {
                (event["action"], event["outcome"]) for event in events
            }
    assert all("Private maintenance note" not in str(event) for event in events)
