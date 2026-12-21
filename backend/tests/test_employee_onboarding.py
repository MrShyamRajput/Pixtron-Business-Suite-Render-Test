from dataclasses import replace
from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlsplit
from uuid import UUID, uuid4

import pyotp
import pytest

from app.core.tokens import decode_access_token
from app.main import app, settings
from app.modules.settings.hr import EmployeeMembership
from app.modules.settings.scopes import ResourceScope
from app.shared.email_service import EmailDeliveryError
from test_rbac import AUTH, REPORTS, SETTINGS, context, roles, write_grants
from test_tenants import invitation


ONBOARD = f"{SETTINGS}/employee-accounts"
PASSWORD = "Employee-Phase2-Test!"


def employee(hr, tenant, email, *, active=True):
    person = EmployeeMembership(tenant_id=tenant, employee_id=uuid4(), active=active, login_email=email)
    hr.memberships[(tenant, person.employee_id)] = person
    return person


def request_body(person, *role_ids):
    return {"name": "Verified Employee", "email": person.login_email,
            "employee_id": str(person.employee_id), "role_ids": list(role_ids)}


def setup(client, email, password=PASSWORD):
    token = invitation(email)
    return client.post(f"{AUTH}/password/setup", json={"token": token, "password": password})


def sign_in(client, email, *, enrollment=True, secret=None, password=PASSWORD):
    start = client.post(f"{AUTH}/login", json={"email": email, "password": password})
    assert start.status_code == 200
    body = start.json()
    assert body["access_token"] is None
    assert body["next_step"] == ("mfa_enrollment" if enrollment else "mfa_verification")
    challenge = {"challenge_id": body["challenge_id"]}
    if enrollment:
        provisioning = client.post(f"{AUTH}/mfa/enroll", json=challenge)
        assert provisioning.status_code == 200
        secret = parse_qs(urlsplit(provisioning.json()["provisioning_uri"]).query)["secret"][0]
        invalid = "000000" if pyotp.TOTP(secret).now() != "000000" else "111111"
        assert client.post(f"{AUTH}/mfa/verify", json={**challenge, "code": invalid}).status_code == 401
    verified = client.post(f"{AUTH}/mfa/verify", json={**challenge, "code": pyotp.TOTP(secret).now()})
    assert verified.status_code == 200
    result = verified.json()
    claims = decode_access_token(result["access_token"], settings)
    return {"Authorization": f"Bearer {result['access_token']}"}, {
        "session_id": claims["sid"], "user_id": claims["sub"], "tenant_id": claims["tenant_id"],
        "refresh_token": result["refresh_token"],
    }, secret


def test_employee_multi_role_invitation_login_and_deactivation(context, totp_clock):
    client, platform, admin, tenant, service, hr, permission, records = context
    defaults = roles(client, admin)
    custom_id = client.post(f"{SETTINGS}/roles", headers=admin,
                            json={"name": "Reporting Reader"}).json()["data"]["id"]
    assert write_grants(client, admin, custom_id, (permission, "own")).status_code == 200
    person = employee(hr, tenant, "employee-login@example.com")
    payload = request_body(person, defaults["hr"], defaults["manager"], defaults["employee"], custom_id)
    created = client.post(ONBOARD, headers=admin, json=payload)
    assert created.status_code == 201
    account = created.json()["data"]
    assert account["status"] == "invited" and account["employee_id"] == str(person.employee_id)
    assert {"hr", "manager", "employee"} < set(account["roles"])
    token = invitation(person.login_email)
    assert token not in created.text
    assert client.post(f"{AUTH}/login", json={"email": person.login_email, "password": PASSWORD}).status_code == 401
    assert setup(client, person.login_email).status_code == 200
    assert setup(client, person.login_email).status_code == 400

    headers, refresh, secret = sign_in(client, person.login_email)
    profile = client.get(f"{AUTH}/me", headers=headers).json()["data"]
    assert profile["roles"] == account["roles"]
    records.append(ResourceScope(tenant_id=tenant, owner_user_id=UUID(account["id"])))
    records.append(ResourceScope(tenant_id=uuid4(), owner_user_id=UUID(account["id"])))
    assert client.get(REPORTS, headers=headers).json()["count"] == 1
    assert client.get(f"{REPORTS}/1", headers=headers).status_code == 403
    plan = client.get("/api/v1/subscription-plans", headers=platform).json()["data"][0]
    assert client.patch(f"/api/v1/subscription-plans/{plan['id']}", headers=platform,
                        json={"module_ids": []}).status_code == 200
    assert client.get(REPORTS, headers=headers).status_code == 403
    assert client.get(f"{AUTH}/me", headers=headers).status_code == 200
    totp_clock(30)
    second, _, _ = sign_in(client, person.login_email, enrollment=False, secret=secret)
    pending = client.post(f"{AUTH}/login", json={"email": person.login_email, "password": PASSWORD})
    assert pending.status_code == 200

    hr.memberships[(tenant, person.employee_id)] = replace(person, active=False)
    service.employee_deactivated(tenant, person.employee_id)
    assert client.get(f"{AUTH}/me", headers=headers).status_code == 401
    assert client.get(f"{AUTH}/me", headers=second).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    assert client.post(f"{AUTH}/mfa/verify", json={
        "challenge_id": pending.json()["challenge_id"], "code": pyotp.TOTP(secret).now(),
    }).status_code == 401
    assert client.post(f"{AUTH}/login", json={"email": person.login_email, "password": PASSWORD}).status_code == 401
    assert any(event.action == "settings.create_employee_account" and event.target_id == UUID(account["id"])
               for event in app.state.audit_service.list_events(tenant))


def test_verified_employee_uniqueness_expiry_and_delivery_recovery(context, monkeypatch):
    client, platform, admin, tenant, service, hr, _, _ = context
    defaults = roles(client, admin)
    person = employee(hr, tenant, "new-employee@example.com")
    payload = request_body(person, defaults["employee"])
    service.hr = None
    assert client.post(ONBOARD, headers=admin, json=payload).status_code == 503
    service.hr = hr
    foreign = employee(hr, uuid4(), "foreign-employee@example.com")
    inactive = employee(hr, tenant, "inactive-employee@example.com", active=False)
    for target in (foreign, inactive):
        assert client.post(ONBOARD, headers=admin, json=request_body(target, defaults["employee"])).status_code == 403
    assert client.post(ONBOARD, headers=admin, json={**payload, "email": "mismatch@example.com"}).status_code == 403
    assert client.post(ONBOARD, headers=platform, json=payload).status_code == 403
    assert client.post(ONBOARD, headers=admin, json=request_body(person, defaults["company_admin"])).status_code == 403

    def unavailable(*args):
        raise EmailDeliveryError("Provider diagnostic")

    with monkeypatch.context() as scoped:
        scoped.setattr(app.state.email_service, "send", unavailable)
        response = client.post(ONBOARD, headers=admin, json=payload)
        assert response.status_code == 503
        assert "Provider diagnostic" not in response.text
    assert app.state.user_repository.get_by_email(person.login_email) is None
    start = datetime.now(UTC)
    assert client.post(ONBOARD, headers=admin, json=payload).status_code == 201
    token = invitation(person.login_email)
    from app.core.tokens import hash_refresh_token
    stored = app.state.action_token_repository._tokens[hash_refresh_token(token)]
    assert start + timedelta(hours=24) <= stored.expires_at <= datetime.now(UTC) + timedelta(hours=24)
    stored.expires_at = datetime.now(UTC) - timedelta(seconds=1)
    assert setup(client, person.login_email).status_code == 400
    assert client.post(ONBOARD, headers=admin, json=payload).status_code == 409
    duplicate = employee(hr, tenant, person.login_email)
    assert client.post(ONBOARD, headers=admin, json=request_body(duplicate, defaults["employee"])).status_code == 409
    changed = replace(person, login_email="changed@example.com")
    hr.memberships[(tenant, person.employee_id)] = changed
    assert client.post(ONBOARD, headers=admin, json=request_body(changed, defaults["employee"])).status_code == 409
    foreign_role = service.roles.list(uuid4())[0]
    assert client.post(ONBOARD, headers=admin, json=request_body(duplicate, str(foreign_role.id))).status_code == 404


def test_employee_onboarding_delegation_and_hr_loss(context):
    client, _, admin, tenant, service, hr, permission, _ = context
    defaults = roles(client, admin)
    delegate = employee(hr, tenant, "employee-delegate@example.com")
    candidate = employee(hr, tenant, "delegated-employee@example.com")
    details = client.post(ONBOARD, headers=admin, json=request_body(delegate, defaults["manager"])).json()["data"]
    assert setup(client, delegate.login_email).status_code == 200
    delegate_headers, delegate_refresh, _ = sign_in(client, delegate.login_email)
    role_authority = f"{SETTINGS}/users/{details['id']}/role-assignment-authority"
    onboarding_authority = f"{SETTINGS}/users/{details['id']}/employee-onboarding-authority"
    assert client.put(onboarding_authority, headers=admin, json={"enabled": True}).status_code == 403
    assert client.put(role_authority, headers=admin, json={"enabled": True}).status_code == 200
    payload = request_body(candidate, defaults["employee"])
    assert client.post(ONBOARD, headers=delegate_headers, json=payload).status_code == 403
    assert client.put(onboarding_authority, headers=admin, json={"enabled": True}).status_code == 200
    assert client.put(onboarding_authority, headers=delegate_headers, json={"enabled": True}).status_code == 403
    assert write_grants(client, admin, defaults["employee"], (permission, "company")).status_code == 200
    assert client.post(ONBOARD, headers=delegate_headers, json=payload).status_code == 403
    assert write_grants(client, admin, defaults["manager"], (permission, "company")).status_code == 200
    assert client.post(ONBOARD, headers=delegate_headers, json=payload).status_code == 201

    service.hr = None
    assert setup(client, candidate.login_email).status_code == 400
    assert client.post(f"{AUTH}/refresh", json=delegate_refresh).status_code == 401
    assert client.post(f"{AUTH}/login", json={"email": delegate.login_email,
                                            "password": PASSWORD}).status_code == 401
    assert client.post(ONBOARD, headers=delegate_headers, json=payload).status_code == 403
    service.hr = hr
    assert setup(client, candidate.login_email).status_code == 200


@pytest.mark.parametrize("role_code", ["hr", "employee", "custom"])
def test_single_ordinary_role_login_and_recovery(context, totp_clock, role_code):
    client, _, admin, tenant, _, hr, _, _ = context
    if role_code == "custom":
        role = client.post(f"{SETTINGS}/roles", headers=admin, json={"name": "Local role"}).json()["data"]
        role_id, code = role["id"], role["code"]
    else:
        role_id, code = roles(client, admin)[role_code], role_code
    person = employee(hr, tenant, f"login-{role_code}@example.com")
    created = client.post(ONBOARD, headers=admin, json=request_body(person, role_id))
    assert created.status_code == 201
    assert setup(client, person.login_email).status_code == 200
    headers, refresh, secret = sign_in(client, person.login_email)
    assert client.get(f"{AUTH}/me", headers=headers).json()["data"]["roles"] == [code]
    response = client.post(f"{AUTH}/password/forgot", json={"email": person.login_email})
    assert response.status_code == 200
    message = app.state.email_service.get_messages(person.login_email)[-1]
    token = message.body.split(": ", 1)[1]
    assert token not in response.text
    updated_password = "Employee-New-Phase2-Password!"
    assert client.post(f"{AUTH}/password/reset", json={"token": token, "password": updated_password}).status_code == 200
    assert client.get(f"{AUTH}/me", headers=headers).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    totp_clock(30)
    signed_in, _, _ = sign_in(client, person.login_email, enrollment=False,
                              secret=secret, password=updated_password)
    assert client.get(f"{AUTH}/me", headers=signed_in).status_code == 200
