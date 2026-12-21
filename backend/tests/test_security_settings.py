from concurrent.futures import ThreadPoolExecutor, TimeoutError
from datetime import UTC, datetime, timedelta
from threading import Event

import pytest
from uuid import UUID, uuid4

import pyotp

from app.core.tokens import decode_access_token
from app.main import app, settings
from app.modules.auth.enums import UserRole
from test_employee_onboarding import ONBOARD, employee, request_body, setup, sign_in
from test_rbac import context, roles, tokens_for, user
from test_tenants import AUTH, PASSWORD


POLICY = "/api/v1/settings/security-policy"
PERSONAL = f"{AUTH}/sessions"
COMPANY = "/api/v1/settings/sessions"


def management_id(actor_headers):
    claims = decode_access_token(actor_headers["Authorization"].split()[1], settings)
    record = app.state.session_repository.get_by_id(
        UUID(claims["sid"]), UUID(claims["sub"]),
        UUID(claims["tenant_id"]) if claims["tenant_id"] else None,
    )
    return record.management_id


def backing_session(headers):
    claims = decode_access_token(headers["Authorization"].split()[1], settings)
    return app.state.session_repository._sessions[UUID(claims["sid"])]


def test_company_policy_defaults_limits_and_authorization(context):
    client, platform, admin, tenant, _, _, _, _ = context
    ordinary, _ = tokens_for(user(tenant))
    default = client.get(POLICY, headers=admin).json()["data"]
    assert default["effective"]["mfa_required"] is True
    assert default["effective"]["session_max_hours"] == settings.SESSION_MAX_DAYS * 24
    assert default["effective"]["refresh_rotation"] is True
    assert client.get(POLICY).status_code == 401
    assert client.get(POLICY, headers=ordinary).status_code == 200
    assert client.patch(POLICY, headers=ordinary, json={"session_idle_minutes": 1}).status_code == 403
    assert client.patch(POLICY, headers=platform, json={"session_idle_minutes": 1}).status_code == 403
    for payload in (
        {"session_idle_minutes": 0}, {"session_idle_minutes": settings.SESSION_IDLE_MINUTES + 1},
        {"session_max_hours": settings.SESSION_MAX_DAYS * 24 + 1}, {"password_min_length": 11},
        {"password_min_length": 129}, {"mfa_required": False}, {"session_max_hours": True},
        {"session_idle_minutes": 1, "session_max_hours": 0},
    ):
        assert client.patch(POLICY, headers=admin, json=payload).status_code == 422
    assert client.get(POLICY, headers=admin).json()["data"] == default
    patched = client.patch(POLICY, headers=admin, json={
        "session_idle_minutes": 5, "session_max_hours": 1, "password_min_length": 20,
    })
    assert patched.status_code == 200
    assert client.get(POLICY, headers=ordinary).json()["data"]["effective"]["session_idle_minutes"] == 5
    assert client.get(POLICY, headers=platform).json()["data"] == default
    restored = client.patch(POLICY, headers=admin, json={
        "session_idle_minutes": None, "session_max_hours": None, "password_min_length": None,
    })
    assert restored.json()["data"] == default
    events = app.state.audit_service.list_events(tenant)
    assert {event.outcome for event in events if event.action == "settings.update_security_policy"} == {"success", "failure"}


def test_tightening_and_relaxation_apply_to_existing_sessions(context, totp_clock):
    client, _, admin, tenant, _, _, _, _ = context
    owner = user(tenant)
    idle, idle_refresh = tokens_for(owner)
    old, old_refresh = tokens_for(owner)
    live, _ = tokens_for(owner)
    now = datetime.now(UTC)
    backing_session(idle).last_activity_at = now - timedelta(minutes=7)
    backing_session(old).created_at = now - timedelta(hours=2)
    original_created = backing_session(live).created_at

    assert client.patch(POLICY, headers=admin,
                        json={"session_idle_minutes": 5, "session_max_hours": 1}).status_code == 200
    assert backing_session(live).expires_at == original_created + timedelta(hours=1)
    for headers, refresh in ((idle, idle_refresh), (old, old_refresh)):
        assert client.get(f"{AUTH}/me", headers=headers).status_code == 401
        assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    assert client.get(f"{AUTH}/me", headers=live).status_code == 200

    owner_admin = app.state.user_repository.get_by_email("owner@example.com")
    totp_clock(30)
    login = client.post(f"{AUTH}/login", json={"email": owner_admin.email, "password": PASSWORD})
    assert login.status_code == 200
    result = client.post(f"{AUTH}/mfa/verify", json={
        "challenge_id": login.json()["challenge_id"], "code": pyotp.TOTP(owner_admin.mfa_secret).now(),
    })
    assert result.status_code == 200
    new_headers = {"Authorization": f"Bearer {result.json()['access_token']}"}
    new_session = backing_session(new_headers)
    assert new_session.expires_at - new_session.created_at == timedelta(hours=1)

    # This session crosses the tightened idle boundary without an authentication attempt.
    backing_session(live).last_activity_at = datetime.now(UTC) - timedelta(minutes=6)
    assert client.patch(POLICY, headers=admin,
                        json={"session_idle_minutes": None, "session_max_hours": None}).status_code == 200
    assert client.get(f"{AUTH}/me", headers=live).status_code == 401
    assert client.get(f"{AUTH}/me", headers=idle).status_code == 401
    assert client.get(f"{AUTH}/me", headers=old).status_code == 401
    assert new_session.expires_at - new_session.created_at == timedelta(hours=1)


def test_policy_update_serializes_refresh(context, monkeypatch):
    client, _, admin, tenant, _, _, _, _ = context
    account = user(tenant)
    headers, refresh = tokens_for(account)
    backing_session(headers).last_activity_at = datetime.now(UTC) - timedelta(minutes=3)
    sessions = app.state.session_repository
    enforce = sessions.enforce_tenant_limits
    updating, release, starting_refresh = Event(), Event(), Event()

    def delayed(*args):
        updating.set()
        assert release.wait(5)
        return enforce(*args)

    def rotate():
        starting_refresh.set()
        return client.post(f"{AUTH}/refresh", json=refresh)

    monkeypatch.setattr(sessions, "enforce_tenant_limits", delayed)
    with ThreadPoolExecutor(max_workers=2) as workers:
        policy = workers.submit(client.patch, POLICY, headers=admin, json={"session_idle_minutes": 1})
        try:
            assert updating.wait(5)
            pending = workers.submit(rotate)
            assert starting_refresh.wait(5)
            with pytest.raises(TimeoutError):
                pending.result(timeout=0.2)
        finally:
            release.set()
        assert policy.result(timeout=5).status_code == 200
        assert pending.result(timeout=5).status_code == 401


def test_policy_controls_future_password_setup_reset_and_change(context, totp_clock):
    client, _, admin, tenant, _, hr, _, _ = context
    employee_record = employee(hr, tenant, "security-policy-employee@example.com")
    ordinary_role = roles(client, admin)["employee"]
    assert client.post(ONBOARD, headers=admin,
                       json=request_body(employee_record, ordinary_role)).status_code == 201
    assert client.patch(POLICY, headers=admin, json={"password_min_length": 30}).status_code == 200
    assert setup(client, employee_record.login_email).status_code == 400
    password = "A-Long-Employee-Password-For-Setup!"
    assert setup(client, employee_record.login_email, password).status_code == 200
    headers, _, secret = sign_in(client, employee_record.login_email, password=password)

    denied_change = client.post(f"{AUTH}/password/change", headers=headers, json={
        "current_password": password, "new_password": "Too-short-for-company!",
    })
    assert denied_change.status_code == 400
    assert client.get(f"{AUTH}/me", headers=headers).status_code == 200
    response = client.post(f"{AUTH}/password/forgot", json={"email": employee_record.login_email})
    assert response.status_code == 200
    token = app.state.email_service.get_messages(employee_record.login_email)[-1].body.split(": ", 1)[1]
    assert client.post(f"{AUTH}/password/reset", json={
        "token": token, "password": "Too-short-for-company!",
    }).status_code == 400
    replacement = "A-Long-Replacement-Employee-Password!"
    assert client.post(f"{AUTH}/password/reset", json={"token": token, "password": replacement}).status_code == 200
    assert client.get(f"{AUTH}/me", headers=headers).status_code == 401
    totp_clock(30)
    new_headers, _, _ = sign_in(client, employee_record.login_email, enrollment=False,
                                secret=secret, password=replacement)
    assert client.post(f"{AUTH}/password/change", headers=new_headers, json={
        "current_password": replacement, "new_password": "A-Different-Long-Employee-Password!",
    }).status_code == 200
    assert client.get(f"{AUTH}/me", headers=new_headers).status_code == 401
    owner = app.state.user_repository.get_by_email("owner@example.com")
    assert client.post(f"{AUTH}/login", json={"email": owner.email, "password": PASSWORD}).status_code == 200


def test_personal_and_company_session_management_is_scoped(context):
    client, platform, admin, tenant, service, _, _, _ = context
    actor = user(tenant)
    first, first_refresh = tokens_for(actor)
    second, second_refresh = tokens_for(actor)
    peer = user(tenant)
    default_roles = roles(client, admin)
    platform_actor = app.state.user_repository.get_by_email(str(settings.SUPER_ADMIN_EMAIL))
    service.assign_roles(platform_actor, tenant, peer.id,
                         [UUID(default_roles["company_admin"]), UUID(default_roles["employee"])])
    peer = service.users.get_by_id(peer.id, tenant)
    peer_headers, _ = tokens_for(peer)
    foreign_headers, _ = tokens_for(user(uuid4()))

    first_id, second_id = management_id(first), management_id(second)
    peer_id, foreign_id = management_id(peer_headers), management_id(foreign_headers)
    assert first_id != backing_session(first).id
    personal = client.get(PERSONAL, headers=first, params={"limit": 1}).json()
    assert personal["total"] == 2 and len(personal["data"]) == 1
    assert personal["data"][0]["current"] is True
    assert set(personal["data"][0]) == {"session_id", "created_at", "last_activity_at", "expires_at", "current"}
    assert client.get(PERSONAL, headers=platform).json()["total"] == 1

    listing = client.get(COMPANY, headers=admin, params={"limit": 1}).json()
    assert listing["total"] == 2 and len(listing["data"]) == 1
    assert listing["data"][0]["user_id"] == str(actor.id)
    assert client.get(COMPANY, headers=admin, params={"user_id": str(peer.id)}).json()["total"] == 0
    assert client.get(COMPANY, headers=first).status_code == 403
    assert client.get(COMPANY, headers=platform).status_code == 403

    assert client.delete(f"{PERSONAL}/{peer_id}", headers=first).status_code == 404
    assert client.delete(f"{COMPANY}/{peer_id}", headers=admin).status_code == 404
    assert client.delete(f"{COMPANY}/{foreign_id}", headers=admin).status_code == 404
    assert client.get(f"{AUTH}/me", headers=peer_headers).status_code == 200
    assert client.delete(f"{COMPANY}/{second_id}", headers=admin).status_code == 204
    assert client.get(f"{AUTH}/me", headers=second).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=second_refresh).status_code == 401
    assert client.delete(f"{PERSONAL}/{first_id}", headers=first).status_code == 204
    assert client.get(f"{AUTH}/me", headers=first).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=first_refresh).status_code == 401
    assert client.delete(f"{COMPANY}/{second_id}", headers=admin).status_code == 404
    events = app.state.audit_service.list_events(tenant)
    assert any(event.action == "settings.revoke_company_session" and event.resource_id == second_id for event in events)
    assert any(event.action == "settings.revoke_personal_session" and event.resource_id == first_id for event in events)
    assert any(event.action == "settings.revoke_company_session" and event.outcome == "failure" for event in events)
