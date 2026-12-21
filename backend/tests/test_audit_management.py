from dataclasses import replace
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest

from app.main import app
from app.modules.audit.schemas import AuditQuery
from app.modules.audit.service import InMemoryAuditService
from app.modules.auth.enums import UserRole
from app.modules.settings.hr import EmployeeMembership
from test_multi_role import custom_role, replace_roles
from test_rbac import SETTINGS, context, roles, tokens_for, user, write_grants


AUDIT = "/api/v1/audit/events"


def test_metadata_is_allowlisted_immutable_and_query_authorizes_first():
    audit = InMemoryAuditService()
    tenant, other = uuid4(), uuid4()
    metadata = {
        "http_status": 201, "affected_count": 1, "password": "private-password",
        "token": "private-token", "payload": {"secret": "private-otp"},
    }
    first = audit.record("add", "success", tenant_id=tenant, module="crm", feature="contact",
                         resource_type="contact", resource_id=uuid4(), metadata=metadata)
    second = audit.record("add", "success", tenant_id=other, module="crm", feature="contact",
                          metadata={"http_status": "private-password", "affected_count": True})
    metadata["affected_count"] = 20
    first.metadata["http_status"] = 500
    assert first.metadata == {"http_status": 201, "affected_count": 1}
    assert second.metadata == {}
    assert first.created_at.utcoffset() == timedelta(0)
    seen = []

    def permitted(event):
        seen.append(event.id)
        return event.tenant_id == tenant

    hits, count = audit.query(AuditQuery(tenant_id=other), permitted)
    assert (hits, count) == ([], 0)
    assert seen == [first.id, second.id]
    with pytest.raises(ValueError):
        audit.record("raw password value", "failure")
    with pytest.raises(ValueError):
        audit.record("bad_actor", "failure", actor_id="private-token")


def test_admin_listing_filters_pagination_and_tenant_boundaries(context):
    client, platform, admin, tenant, _, _, _, _ = context
    audit = app.state.audit_service
    other, resource, actor = uuid4(), uuid4(), uuid4()
    first = audit.record("auditfixture.read", "success", actor_id=actor, tenant_id=tenant,
                         module="crm", feature="contact", resource_type="contact", resource_id=resource,
                         metadata={"http_status": 200, "password": "hidden-password"})
    second = audit.record("auditfixture.read", "failure", tenant_id=tenant, module="crm", feature="contact")
    foreign = audit.record("auditfixture.read", "success", tenant_id=other, module="crm", feature="contact")
    system = audit.record("auditfixture.read", "failure", module="auth", feature="login")
    criteria = {"action": "auditfixture.read"}
    page = client.get(AUDIT, headers=platform, params={**criteria, "limit": 2, "sort": "oldest"}).json()
    expected = sorted([first, second, foreign, system], key=lambda event: (event.created_at, event.id))
    assert page["total"] == 4 and page["limit"] == 2 and page["offset"] == 0
    assert [row["id"] for row in page["data"]] == [str(event.id) for event in expected[:2]]
    next_page = client.get(AUDIT, headers=platform, params={
        **criteria, "limit": 2, "offset": 2, "sort": "oldest",
    }).json()
    assert [row["id"] for row in next_page["data"]] == [str(event.id) for event in expected[2:]]

    company = client.get(AUDIT, headers=admin, params=criteria).json()
    assert company["total"] == 2
    assert {row["id"] for row in company["data"]} == {str(first.id), str(second.id)}
    assert all(row["tenant_id"] == str(tenant) for row in company["data"])
    for extra in ({"tenant_id": str(other)}, {"visibility": "platform"}):
        denied = client.get(AUDIT, headers=admin, params={**criteria, **extra})
        assert denied.status_code == 403 and "total" not in denied.json()
    assert client.get(AUDIT, params=criteria).status_code == 401

    filtered = client.get(AUDIT, headers=admin, params={
        **criteria, "actor_id": str(actor), "tenant_id": str(tenant), "module": "crm",
        "feature": "contact", "resource_type": "contact", "resource_id": str(resource),
        "outcome": "success", "start_at": first.created_at.isoformat(), "end_at": first.created_at.isoformat(),
    })
    assert filtered.status_code == 200
    assert filtered.json()["data"][0]["metadata"] == {"http_status": 200}
    assert "hidden-password" not in filtered.text
    assert filtered.json()["total"] == 1
    assert client.get(AUDIT, headers=platform, params={**criteria, "visibility": "platform"}).json()["total"] == 1
    assert client.get(AUDIT, headers=platform, params={**criteria, "tenant_id": str(other)}).json()["total"] == 1

    for invalid in ({"sort": "bad"}, {"limit": 101}, {"offset": -1}, {"actor_id": "private-token"},
                    {"start_at": datetime.now(UTC).isoformat(), "end_at": first.created_at.isoformat()}):
        response = client.get(AUDIT, headers=platform, params=invalid)
        assert response.status_code == 422
        assert "private-token" not in response.text
    for method in ("POST", "PUT", "PATCH", "DELETE"):
        assert client.request(method, AUDIT, headers=platform).status_code == 405
    preserved = client.get(AUDIT, headers=platform, params={"action": "company.register_company"}).json()["data"]
    assert any(row["feature"] == "registration" and row["resource_type"] == "company" for row in preserved)


def test_explicit_audit_permission_uses_live_actor_scopes_and_entitlements(context):
    client, platform, admin, tenant, service, hr, _, _ = context
    audit = app.state.audit_service
    reader, teammate, department_peer, stranger = [user(tenant, UserRole.MANAGER) for _ in range(4)]
    team, department = uuid4(), uuid4()
    for actor, teams, departments in (
        (reader, {team}, {department}), (teammate, {team}, set()),
        (department_peer, set(), {department}), (stranger, set(), set()),
    ):
        person = uuid4()
        hr.memberships[(tenant, person)] = EmployeeMembership(
            tenant_id=tenant, employee_id=person, active=True,
            team_ids=frozenset(teams), department_ids=frozenset(departments),
        )
        service.link_employee(tenant, actor.id, person)
    role_ids = roles(client, admin)
    custom = custom_role(client, admin, "Audit Department")
    assert replace_roles(client, admin, reader, [role_ids["manager"], custom["id"]]).status_code == 200
    reader = service.users.get_by_id(reader.id, tenant)
    headers, _ = tokens_for(reader)
    marker = "auditfixture.scope"
    params = {"action": marker}
    events = {
        label: audit.record(marker, "success", tenant_id=tenant, actor_id=actor.id if actor else None,
                            module=module, feature="fixture")
        for label, actor, module in (
            ("self", reader, "auth"), ("team", teammate, "reports"), ("department", department_peer, "auth"),
            ("stranger", stranger, "auth"), ("anonymous", None, "auth"), ("unentitled", reader, "inventory"),
        )
    }
    audit.record(marker, "success", tenant_id=uuid4(), actor_id=reader.id, module="auth")
    assert client.get(AUDIT, headers=headers, params=params).status_code == 403
    permission = service.permissions.get(("audit", "event", "read"))

    def visible(*labels):
        response = client.get(AUDIT, headers=headers, params=params)
        assert response.status_code == 200
        assert response.json()["total"] == len(labels)
        assert {row["id"] for row in response.json()["data"]} == {str(events[label].id) for label in labels}

    assert write_grants(client, admin, role_ids["manager"], (permission, "own")).status_code == 200
    visible("self")
    assert write_grants(client, admin, role_ids["manager"], (permission, "team")).status_code == 200
    visible("self", "team")
    assert write_grants(client, admin, custom["id"], (permission, "department")).status_code == 200
    visible("self", "team", "department")

    peer = service.users.get_by_id(department_peer.id, tenant)
    peer_key = (tenant, peer.employee_id)
    hr.memberships[peer_key] = replace(hr.memberships[peer_key], active=False)
    visible("self", "team")
    plan = client.get("/api/v1/subscription-plans", headers=platform).json()["data"][0]
    assert client.patch(f"/api/v1/subscription-plans/{plan['id']}", headers=platform,
                        json={"module_ids": []}).status_code == 200
    visible("self")
    assert write_grants(client, admin, custom["id"], (permission, "company")).status_code == 200
    visible("self", "department", "stranger", "anonymous")

    assert write_grants(client, admin, role_ids["manager"]).status_code == 200
    assert write_grants(client, admin, custom["id"]).status_code == 200
    assert client.get(AUDIT, headers=headers, params=params).status_code == 403
