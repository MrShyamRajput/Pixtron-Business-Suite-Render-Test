from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from threading import Barrier
from uuid import UUID

import pyotp

from app.core.tokens import hash_refresh_token
from app.main import app
from app.modules.auth.enums import UserStatus
from app.shared.email_service import EmailDeliveryError
from test_employee_onboarding import ONBOARD, PASSWORD, setup, sign_in
from test_hr_api import API, EMPLOYEES, create_employee, hr_company
from test_rbac import assign, roles
from test_tenants import AUTH, invitation, onboard, platform, register, registration


CONFIRM = API + "/hr/mailbox-verification/confirm"


def request_verification(client, admin, employee, email):
    response = client.post(f"{EMPLOYEES}/{employee}/mailbox-verification", headers=admin)
    assert response.status_code == 202
    token = invitation(email)
    assert token not in response.text
    return token


def confirm(client, token, **kwargs):
    return client.post(CONFIRM, json={"token": token}, **kwargs)


def onboard_verified(client, admin, employee, email):
    payload = {
        "employee_id": employee, "email": email, "name": "Employee Fixture",
        "role_ids": [roles(client, admin)["employee"]],
    }
    response = client.post(ONBOARD, headers=admin, json=payload)
    assert response.status_code == 201
    account = response.json()["data"]
    assert account["id"] != account["employee_id"]
    assert client.post(ONBOARD, headers=admin, json=payload).status_code == 409
    return account


def test_verified_onboarding_withdrawal_and_fresh_mfa(hr_company, totp_clock):
    client, _, admin, tenant, _ = hr_company
    employee = create_employee(client, admin, "PROOF")
    email = "proof@example.com"
    token = request_verification(client, admin, employee, email)
    assert app.state.user_repository.get_by_email(email) is None
    assert confirm(client, token).json() == {"success": True}
    assert confirm(client, token).status_code == 400
    account = onboard_verified(client, admin, employee, email)
    assert setup(client, email).status_code == 200
    access, refresh, secret = sign_in(client, email)
    totp_clock(30)

    assert client.patch(f"{EMPLOYEES}/{employee}", headers=admin, json={"email": "contact@example.com"}).status_code == 200
    assert app.state.user_repository.get_by_email("contact@example.com") is None
    assert app.state.settings_service.hr.get_membership(tenant, UUID(employee)).login_email == email
    assert client.get(f"{AUTH}/me", headers=access).status_code == 200
    pending = client.post(f"{AUTH}/login", json={"email": email, "password": PASSWORD}).json()["challenge_id"]
    reset_token = app.state.action_token_repository.issue(UUID(account["id"]), tenant, "password_reset", 15)
    pending_proof = request_verification(client, admin, employee, email)
    endpoint = f"{EMPLOYEES}/{employee}/mailbox-verification"
    assert client.delete(endpoint, headers=access).status_code == 403
    assert client.delete(endpoint, headers=admin).status_code == 200
    assert confirm(client, pending_proof).status_code == 400
    assert app.state.user_repository.get_by_email(email).status == UserStatus.INACTIVE
    assert client.get(f"{AUTH}/me", headers=access).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    assert client.post(f"{AUTH}/login", json={"email": email, "password": PASSWORD}).status_code == 401
    assert client.post(f"{AUTH}/mfa/verify", json={
        "challenge_id": pending, "code": pyotp.TOTP(secret).now(),
    }).status_code == 401
    assert client.post(f"{AUTH}/password/reset", json={"token": reset_token, "password": PASSWORD}).status_code == 400
    messages = len(app.state.email_service.get_messages(email))
    assert client.post(f"{AUTH}/password/forgot", json={"email": email}).status_code == 200
    assert len(app.state.email_service.get_messages(email)) == messages

    reactivation = f"{ONBOARD}/{employee}/reactivate"
    assert client.post(reactivation, headers=admin).status_code == 403
    assert confirm(client, request_verification(client, admin, employee, email)).status_code == 200
    assert app.state.email_service.get_messages("contact@example.com") == []
    assert client.post(f"{AUTH}/login", json={"email": email, "password": PASSWORD}).status_code == 401
    assert client.post(reactivation, headers=admin).json()["data"]["status"] == "active"
    assert client.post(reactivation, headers=admin).status_code == 409
    fresh, _, _ = sign_in(client, email, enrollment=False, secret=secret)
    assert client.get(f"{AUTH}/me", headers=fresh).status_code == 200
    assert client.get(f"{AUTH}/me", headers=access).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    events = app.state.audit_service.list_events(tenant)
    for action in ("hr.send_mailbox_verification", "hr.confirm_mailbox_verification",
                   "hr.withdraw_mailbox_verification", "settings.reactivate_employee_account"):
        assert any(event.action == action and event.outcome == "success" and event.resource_id == UUID(employee)
                   for event in events)


def test_hr_status_route_revokes_refresh_and_pending_mfa_until_explicit_reactivation(hr_company, totp_clock):
    client, _, admin, tenant, _ = hr_company
    employee = create_employee(client, admin, "STATUS-REVOCATION")
    email = "status-revocation@example.com"
    assert confirm(client, request_verification(client, admin, employee, email)).status_code == 200
    onboard_verified(client, admin, employee, email)
    assert setup(client, email).status_code == 200
    access, refresh, secret = sign_in(client, email)
    totp_clock(30)
    challenge = client.post(f"{AUTH}/login", json={"email": email, "password": PASSWORD})
    assert challenge.status_code == 200
    pending_id = challenge.json()["challenge_id"]

    status_url = f"{EMPLOYEES}/{employee}/status"
    inactive = client.patch(status_url, headers=admin, json={"employmentStatus": "Inactive"})
    assert inactive.status_code == 200
    assert inactive.json()["data"]["employmentStatus"] == "Inactive"
    assert app.state.user_repository.get_by_email(email).status == UserStatus.INACTIVE
    assert client.get(f"{AUTH}/me", headers=access).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    assert client.post(f"{AUTH}/mfa/verify", json={
        "challenge_id": pending_id, "code": pyotp.TOTP(secret).now(),
    }).status_code == 401
    assert client.post(f"{AUTH}/login", json={"email": email, "password": PASSWORD}).status_code == 401

    active = client.patch(status_url, headers=admin, json={"employmentStatus": "Active"})
    assert active.status_code == 200
    assert client.post(f"{AUTH}/login", json={"email": email, "password": PASSWORD}).status_code == 401
    reactivated = client.post(f"{ONBOARD}/{employee}/reactivate", headers=admin)
    assert reactivated.status_code == 200
    assert reactivated.json()["data"]["status"] == "active"
    fresh, _, _ = sign_in(client, email, enrollment=False, secret=secret)
    assert client.get(f"{AUTH}/me", headers=fresh).status_code == 200
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401


def test_token_hash_expiry_resend_and_approved_rate_limits(hr_company):
    client, _, admin, tenant, _ = hr_company
    employee = create_employee(client, admin, "LIMIT")
    email = "limit@example.com"
    first = request_verification(client, admin, employee, email)
    second = request_verification(client, admin, employee, email)
    tokens = app.state.action_token_repository._tokens
    record = tokens[hash_refresh_token(second)]
    assert second not in tokens and second not in repr(record)
    assert record.tenant_id == tenant and record.user_id == UUID(employee) and record.revision is not None
    remaining = record.expires_at - datetime.now(UTC)
    assert timedelta(hours=23, minutes=59) < remaining <= timedelta(hours=24)
    assert confirm(client, first).status_code == 400
    record.expires_at = datetime.now(UTC) - timedelta(seconds=1)
    assert confirm(client, second).status_code == 400
    third = request_verification(client, admin, employee, email)
    endpoint = f"{EMPLOYEES}/{employee}/mailbox-verification"
    assert client.post(endpoint, headers=admin).status_code == 429
    assert confirm(client, third).status_code == 200
    assert confirm(client, third, headers={"X-Forwarded-For": "192.0.2.1"}).status_code == 400
    assert confirm(client, third, headers={"X-Forwarded-For": "192.0.2.2"}).status_code == 400
    assert confirm(client, third, headers={"X-Forwarded-For": "192.0.2.3"}).status_code == 429


def test_delivery_failure_and_pre_account_email_revision(hr_company, monkeypatch):
    client, _, admin, tenant, _ = hr_company
    employee = create_employee(client, admin, "REVISION")
    email = "revision@example.com"
    token = request_verification(client, admin, employee, email)
    assert confirm(client, token).status_code == 200
    stale = request_verification(client, admin, employee, email)
    for address in ("different@example.com", email):
        assert client.patch(f"{EMPLOYEES}/{employee}", headers=admin, json={"email": address}).status_code == 200
    assert confirm(client, stale).status_code == 400
    assert app.state.settings_service.hr.get_membership(tenant, UUID(employee)).login_email is None
    original_send = app.state.email_service.send

    def send_then_fail(*args):
        original_send(*args)
        raise EmailDeliveryError("private transport detail")

    with monkeypatch.context() as scoped:
        scoped.setattr(app.state.email_service, "send", send_then_fail)
        failed = client.post(f"{EMPLOYEES}/{employee}/mailbox-verification", headers=admin)
    assert failed.status_code == 503
    undelivered = invitation(email)
    assert undelivered not in failed.text and "private transport detail" not in failed.text
    assert confirm(client, undelivered).status_code == 400
    assert any(event.action == "hr.send_mailbox_verification" and event.outcome == "failure"
               for event in app.state.audit_service.list_events(tenant))


def test_foreign_and_protected_accounts_cannot_manage_mailbox_or_reactivate(hr_company):
    client, platform, admin, tenant, plan = hr_company
    employee = create_employee(client, admin, "FOREIGN")
    company = register(client, platform, registration(plan, "other-company@example.com"))
    other, _ = onboard(client, platform, company, "other-company@example.com", check_replay=False)
    endpoint = f"{EMPLOYEES}/{employee}/mailbox-verification"
    assert client.post(endpoint, headers=other).status_code == 404
    assert client.delete(endpoint, headers=other).status_code == 404
    assert client.post(f"{ONBOARD}/{employee}/reactivate", headers=other).status_code == 404
    assert client.post(endpoint, headers=platform).status_code == 403
    assert client.post(endpoint).status_code == 401

    email = "foreign@example.com"
    assert confirm(client, request_verification(client, admin, employee, email)).status_code == 200
    account = onboard_verified(client, admin, employee, email)
    target = app.state.user_repository.get_by_id(UUID(account["id"]), tenant)
    assert assign(client, platform, target, roles(client, admin)["company_admin"], tenant).status_code == 200
    assert client.post(endpoint, headers=admin).status_code == 403
    assert client.delete(endpoint, headers=admin).status_code == 403
    assert client.patch(f"{EMPLOYEES}/{employee}/status", headers=admin, json={"employmentStatus": "Inactive"}).status_code == 200
    assert client.patch(f"{EMPLOYEES}/{employee}/status", headers=admin, json={"employmentStatus": "Active"}).status_code == 200
    assert client.post(f"{ONBOARD}/{employee}/reactivate", headers=admin).status_code == 403
    assert client.post(f"{ONBOARD}/{employee}/reactivate", headers=platform).status_code == 403


def test_confirmation_and_offboarding_share_the_authentication_lock(hr_company):
    client, _, admin, tenant, _ = hr_company
    employee = create_employee(client, admin, "RACE")
    email = "race@example.com"
    token = request_verification(client, admin, employee, email)
    gate = Barrier(2)

    def verify():
        gate.wait(timeout=10)
        return confirm(client, token).status_code

    def offboard():
        gate.wait(timeout=10)
        return client.patch(f"{EMPLOYEES}/{employee}/status", headers=admin,
                            json={"employmentStatus": "Terminated"}).status_code

    with ThreadPoolExecutor(max_workers=2) as executor:
        verification = executor.submit(verify)
        termination = executor.submit(offboard)
        assert termination.result(timeout=20) == 200
        assert verification.result(timeout=20) in {200, 400}
    membership = app.state.settings_service.hr.get_membership(tenant, UUID(employee))
    assert not membership.active
    assert confirm(client, token).status_code == 400
    assert client.post(ONBOARD, headers=admin, json={
        "employee_id": employee, "email": email, "name": "Fixture",
        "role_ids": [roles(client, admin)["employee"]],
    }).status_code == 403


def test_missing_proof_blocks_existing_challenges_refresh_and_recovery(hr_company, totp_clock):
    client, _, admin, tenant, _ = hr_company
    employee = create_employee(client, admin, "MISSING")
    email = "missing@example.com"
    assert confirm(client, request_verification(client, admin, employee, email)).status_code == 200
    account = onboard_verified(client, admin, employee, email)
    assert setup(client, email).status_code == 200
    _, refresh, secret = sign_in(client, email)
    totp_clock(30)
    pending = client.post(f"{AUTH}/login", json={"email": email, "password": PASSWORD}).json()["challenge_id"]
    reset = app.state.action_token_repository.issue(UUID(account["id"]), tenant, "password_reset", 15)
    # Simulate absent evidence separately from the withdrawal API's account and token revocation.
    with app.state.auth_lock:
        app.state.mailbox_verification.clear(tenant, UUID(employee))
    assert app.state.user_repository.get_by_email(email).status == UserStatus.ACTIVE
    assert client.post(f"{AUTH}/mfa/verify", json={
        "challenge_id": pending, "code": pyotp.TOTP(secret).now(),
    }).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    assert client.post(f"{AUTH}/login", json={"email": email, "password": PASSWORD}).status_code == 401
    assert client.post(f"{AUTH}/password/reset", json={"token": reset, "password": PASSWORD}).status_code == 400
    sent = len(app.state.email_service.get_messages(email))
    assert client.post(f"{AUTH}/password/forgot", json={"email": email}).status_code == 200
    assert len(app.state.email_service.get_messages(email)) == sent


def test_reactivation_before_password_setup_reissues_invitation(hr_company, monkeypatch):
    client, _, admin, _, _ = hr_company
    employee = create_employee(client, admin, "INVITED")
    email = "invited@example.com"
    assert confirm(client, request_verification(client, admin, employee, email)).status_code == 200
    onboard_verified(client, admin, employee, email)
    first_invite = invitation(email)
    status = f"{EMPLOYEES}/{employee}/status"
    reactivate = f"{ONBOARD}/{employee}/reactivate"
    assert client.patch(status, headers=admin, json={"employmentStatus": "Inactive"}).status_code == 200
    assert client.post(reactivate, headers=admin).status_code == 403
    assert client.patch(status, headers=admin, json={"employmentStatus": "On Leave"}).status_code == 200
    assert setup(client, email).status_code == 400

    def delivery_failure(*args):
        raise EmailDeliveryError("private transport detail")

    with monkeypatch.context() as scoped:
        scoped.setattr(app.state.email_service, "send", delivery_failure)
        assert client.post(reactivate, headers=admin).status_code == 503
    assert app.state.user_repository.get_by_email(email).status == UserStatus.INACTIVE
    assert client.post(reactivate, headers=admin).json()["data"]["status"] == "invited"
    assert invitation(email) != first_invite
    assert client.post(f"{AUTH}/password/setup", json={"token": first_invite, "password": PASSWORD}).status_code == 400
    assert setup(client, email).status_code == 200
    sign_in(client, email)


def test_only_explicit_onboarding_delegates_can_send_verification(hr_company):
    client, _, admin, _, _ = hr_company
    delegate = create_employee(client, admin, "DELEGATE")
    email = "delegate@example.com"
    assert confirm(client, request_verification(client, admin, delegate, email)).status_code == 200
    account = onboard_verified(client, admin, delegate, email)
    assert setup(client, email).status_code == 200
    access, _, _ = sign_in(client, email)
    employee = create_employee(client, admin, "CANDIDATE")
    endpoint = f"{EMPLOYEES}/{employee}/mailbox-verification"
    assert client.post(endpoint, headers=access).status_code == 403
    settings = f"{API}/settings/users/{account['id']}"
    assert client.put(f"{settings}/role-assignment-authority", headers=admin, json={"enabled": True}).status_code == 200
    assert client.post(endpoint, headers=access).status_code == 403
    assert client.put(f"{settings}/employee-onboarding-authority", headers=admin, json={"enabled": True}).status_code == 200
    assert confirm(client, request_verification(client, access, employee, "candidate@example.com")).status_code == 200
    assert client.delete(endpoint, headers=access).status_code == 403
    assert client.post(f"{ONBOARD}/{employee}/reactivate", headers=access).status_code == 403
