from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlparse
from uuid import UUID, uuid4

import pyotp
import pytest
from fastapi.testclient import TestClient

from app.core.tokens import decode_access_token
from app.main import app, settings
from app.modules.tenants import services
from app.modules.auth.enums import UserRole, UserStatus
from app.modules.auth.models import User
from app.modules.auth.session_service import SessionService
from test_password_api import login_test_admin


COMPANIES = "/api/v1/companies"
PLANS = "/api/v1/subscription-plans"
AUTH = "/api/v1/auth"
PASSWORD = "CompanyAdmin-Passphrase-1"


@pytest.fixture
def platform():
    with TestClient(app) as client:
        headers = login_test_admin(client)
        plan = client.post(PLANS, headers=headers, json={"name": "Standard"})
        assert plan.status_code == 201
        yield client, headers, plan.json()["data"]["id"]


def registration(plan, email="owner@example.com"):
    today = datetime.now(UTC).date()
    return {
        "name": "North Company",
        "email": "office@example.com",
        "phone": "5550123",
        "address": "10 North Avenue",
        "country": "India",
        "admin": {"name": "Company Admin", "email": email},
        "subscription": {
            "plan_id": plan,
            "start_date": today.isoformat(),
            "expiry_date": today.isoformat(),
        },
    }


def register(client, headers, body):
    response = client.post(COMPANIES, headers=headers, json=body)
    assert response.status_code == 201
    return f"{COMPANIES}/{response.json()['data']['id']}"


def invitation(email):
    message = app.state.email_service.get_messages(email)[-1]
    return parse_qs(urlparse(message.body.splitlines()[0].split("link: ")[1]).fragment)["token"][0]


def onboard(client, platform_headers, company, email="owner@example.com", *, check_replay=True):
    activated = client.post(f"{company}/activate", headers=platform_headers)
    assert activated.status_code == 200
    token = invitation(email)
    assert token not in activated.text
    setup = {"token": token, "password": PASSWORD}
    assert client.post(f"{AUTH}/password/setup", json=setup).status_code == 200
    if check_replay:
        assert client.post(f"{AUTH}/password/setup", json=setup).status_code == 400
    login = client.post(f"{AUTH}/login", json={"email": email, "password": PASSWORD})
    assert login.status_code == 200
    assert login.json()["access_token"] is None
    challenge = {"challenge_id": login.json()["challenge_id"]}
    enrolled = client.post(f"{AUTH}/mfa/enroll", json=challenge)
    assert enrolled.status_code == 200
    uri = enrolled.json()["provisioning_uri"]
    secret = parse_qs(urlparse(uri).query)["secret"][0]
    finished = client.post(
        f"{AUTH}/mfa/verify", json={**challenge, "code": pyotp.TOTP(secret).now()},
    )
    assert finished.status_code == 200
    tokens = finished.json()
    claims = decode_access_token(tokens["access_token"], settings)
    return (
        {"Authorization": f"Bearer {tokens['access_token']}"},
        {
            "session_id": claims["sid"],
            "user_id": claims["sub"],
            "tenant_id": claims["tenant_id"],
            "refresh_token": tokens["refresh_token"],
        },
    )


def test_onboarding_and_company_isolation(platform):
    client, headers, plan = platform
    company = register(client, headers, registration(plan))
    other = register(client, headers, registration(plan, "second@example.com"))
    assert client.get(company, headers=headers).json()["data"]["status"] == "inactive"
    assert app.state.email_service.get_messages("owner@example.com") == []

    admin, refresh = onboard(client, headers, company)
    assert client.get(company, headers=admin).status_code == 200
    assert client.get(other, headers=admin).status_code == 403
    assert client.get(COMPANIES, headers=admin).status_code == 403
    assert client.post(f"{other}/activate", headers=admin).status_code == 403
    assert client.post(PLANS, headers=admin, json={"name": "Blocked"}).status_code == 403
    assert client.post(f"{company}/activate", headers=headers).status_code == 200
    assert len(app.state.email_service.get_messages("owner@example.com")) == 1
    result = client.post(f"{AUTH}/refresh", json=refresh)
    assert result.status_code == 200


@pytest.mark.parametrize("transition", ["inactive", "expired", "deleted", "future"])
def test_tenant_status_blocks_existing_access_and_refresh(platform, transition):
    client, headers, plan = platform
    body = registration(plan)
    company = register(client, headers, body)
    admin, refresh = onboard(client, headers, company)
    if transition == "inactive":
        assert client.post(f"{company}/deactivate", headers=headers).status_code == 200
    elif transition == "deleted":
        assert client.delete(company, headers=headers).json()["data"]["status"] == "deleted"
        assert client.post(f"{company}/activate", headers=headers).status_code == 404
        assert client.get(f"{COMPANIES}?status=deleted", headers=headers).json()["data"]
    else:
        day = datetime.now(UTC).date() + timedelta(days=-1 if transition == "expired" else 1)
        dates = {"plan_id": plan, "start_date": str(day), "expiry_date": str(day)}
        assert client.put(f"{company}/subscription", headers=headers, json=dates).status_code == 200

    assert client.get(f"{AUTH}/me", headers=admin).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    if transition in {"expired", "future"}:
        restored = client.put(f"{company}/subscription", headers=headers, json=body["subscription"])
        assert restored.status_code == 200
        assert client.get(f"{AUTH}/me", headers=admin).status_code == 200
        assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 200


@pytest.mark.parametrize("operation", ["deactivate", "delete"])
def test_tenant_lifecycle_revokes_sessions_and_pending_mfa(platform, totp_clock, operation):
    client, platform_headers, plan = platform
    company = register(client, platform_headers, registration(plan))
    company_id = UUID(company.rsplit("/", 1)[1])
    admin, refresh = onboard(client, platform_headers, company)

    users = app.state.user_repository
    sessions = app.state.session_repository
    challenges = app.state.mfa_challenge_repository
    owner = users.get_by_email("owner@example.com")
    other_member = users.create(User(
        name="Second admin", email="second-admin@example.com",
        role=UserRole.COMPANY_ADMIN, tenant_id=company_id,
        status=UserStatus.ACTIVE, mfa_enabled=True,
    ))
    session_service = SessionService(sessions, settings)
    second_session = session_service.create_session(other_member)
    second_claims = decode_access_token(second_session.access_token, settings)
    unrelated_tenant = uuid4()
    unrelated = users.create(User(
        name="Unrelated admin", email="unrelated@example.com",
        role=UserRole.COMPANY_ADMIN, tenant_id=unrelated_tenant,
        status=UserStatus.ACTIVE, mfa_enabled=True,
    ))
    unrelated_session = SessionService(sessions, settings).create_session(unrelated)
    unrelated_claims = decode_access_token(unrelated_session.access_token, settings)
    unrelated_challenge = challenges.create(unrelated.id, unrelated_tenant, "verification", 5)

    login_body = {"email": owner.email, "password": PASSWORD}
    pending = client.post(f"{AUTH}/login", json=login_body).json()["challenge_id"]
    pending_enrollment = challenges.create(other_member.id, company_id, "enrollment", 5)
    challenges.get_or_set_enrollment_secret(pending_enrollment.id, "test-enrollment-secret")

    if operation == "deactivate":
        result = client.post(f"{company}/deactivate", headers=platform_headers)
    else:
        result = client.delete(company, headers=platform_headers)
    assert result.status_code == 200
    assert client.get(f"{AUTH}/me", headers=admin).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    assert client.post(f"{AUTH}/login", json=login_body).status_code == 401
    assert challenges.get_active(UUID(pending)) is None
    assert challenges.get_active(pending_enrollment.id) is None
    assert challenges.get_active(unrelated_challenge.id) is not None
    assert sessions.get_by_id(UUID(second_claims["sid"]), other_member.id, company_id).revoked_at
    assert sessions.get_by_id(
        UUID(unrelated_claims["sid"]), unrelated.id, unrelated_tenant,
    ).revoked_at is None
    assert client.get(f"{AUTH}/me", headers=platform_headers).status_code == 200

    activation = client.post(f"{company}/activate", headers=platform_headers)
    if operation == "delete":
        assert activation.status_code == 404
        return

    assert activation.status_code == 200
    assert client.get(f"{AUTH}/me", headers=admin).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    totp_clock(30)
    code = pyotp.TOTP(owner.mfa_secret).now()
    assert client.post(
        f"{AUTH}/mfa/verify", json={"challenge_id": pending, "code": code},
    ).status_code == 401
    assert client.post(
        f"{AUTH}/mfa/enroll", json={"challenge_id": str(pending_enrollment.id)},
    ).status_code == 401
    fresh = client.post(f"{AUTH}/login", json=login_body)
    assert fresh.status_code == 200
    assert fresh.json()["next_step"] == "mfa_verification"
    finished = client.post(
        f"{AUTH}/mfa/verify", json={"challenge_id": fresh.json()["challenge_id"], "code": code},
    )
    assert finished.status_code == 200
    fresh_headers = {"Authorization": "Bearer " + finished.json()["access_token"]}
    assert client.get(f"{AUTH}/me", headers=fresh_headers).status_code == 200


def test_validation_duplicate_rollback_filters_and_audit(platform):
    client, headers, plan = platform
    body = registration(plan)
    assert client.post(COMPANIES, json=body).status_code == 401
    company = register(client, headers, body)
    duplicate = registration(plan, "OWNER@example.com")
    assert client.post(COMPANIES, headers=headers, json=duplicate).status_code == 409
    missing_plan = registration(str(uuid4()), "unused@example.com")
    assert client.post(COMPANIES, headers=headers, json=missing_plan).status_code == 400
    assert app.state.user_repository.get_by_email("unused@example.com") is None
    assert len(app.state.company_service.companies.list()) == 1

    update = client.patch(company, headers=headers, json={"name": "East Company"})
    assert update.json()["data"]["name"] == "East Company"
    for term in ("EAST", "office@"):
        result = client.get(
            COMPANIES, headers=headers, params={"search": term, "plan_id": plan, "status": "inactive"},
        )
        assert len(result.json()["data"]) == 1

    company_id = app.state.company_service.companies.list()[0].id
    tenant_events = app.state.audit_service.list_events(company_id)
    assert any(event.action == "company.register_company" and event.actor_id for event in tenant_events)
    assert any(
        event.action == "company.register_company" and event.outcome == "failure"
        for event in app.state.audit_service.list_events(None)
    )


def test_company_admin_can_only_update_own_contact_fields(platform):
    client, headers, plan = platform
    company = register(client, headers, registration(plan))
    other = register(client, headers, registration(plan, "second@example.com"))
    admin, _ = onboard(client, headers, company)

    changes = {"email": "new-contact@example.com", "phone": "5550456", "address": "20 East Avenue"}
    updated = client.patch(company, headers=admin, json=changes)
    assert updated.status_code == 200
    assert changes.items() <= updated.json()["data"].items()
    assert client.get(f"{AUTH}/me", headers=admin).json()["data"]["email"] == "owner@example.com"

    for field, value in {"name": "Renamed", "country": "France", "gst_number": "GST"}.items():
        rejected = client.patch(company, headers=admin, json={field: value, "phone": "5550000"})
        assert rejected.status_code == 403
    assert client.get(company, headers=admin).json()["data"]["phone"] == changes["phone"]
    assert client.patch(other, headers=admin, json=changes).status_code == 403

    platform_update = {"name": "Renamed", "country": "France", "gst_number": "GST"}
    updated = client.patch(company, headers=headers, json=platform_update)
    assert updated.status_code == 200
    assert platform_update.items() <= updated.json()["data"].items()

    actor = app.state.user_repository.get_by_email("owner@example.com")
    events = app.state.audit_service.list_events(actor.tenant_id)
    updates = [
        event.outcome for event in events
        if event.action == "company.update_company" and event.actor_id == actor.id
    ]
    assert updates == ["success", "failure", "failure", "failure", "failure"]


def test_resend_expired_invitation_replaces_previous_token(platform, monkeypatch):
    client, headers, plan = platform
    company = register(client, headers, registration(plan))
    assert client.post(f"{company}/activate", headers=headers).status_code == 200
    assert client.get(COMPANIES, headers=headers).json()["data"][0]["can_resend_invitation"] is False
    previous = invitation("owner@example.com")
    assert client.post(f"{company}/invitation/resend", headers=headers).status_code == 400
    after_expiry = datetime.now(UTC) + timedelta(hours=25)

    class AfterExpiry(datetime):
        @classmethod
        def now(cls, tz=None):
            return after_expiry

    monkeypatch.setattr(services, "datetime", AfterExpiry)
    assert client.get(COMPANIES, headers=headers).json()["data"][0]["can_resend_invitation"] is True
    response = client.post(f"{company}/invitation/resend", headers=headers)
    assert response.status_code == 200
    current = invitation("owner@example.com")
    assert current != previous
    assert current not in response.text
    assert client.post(
        f"{AUTH}/password/setup", json={"token": previous, "password": PASSWORD},
    ).status_code == 400
    assert client.post(
        f"{AUTH}/password/setup", json={"token": current, "password": PASSWORD},
    ).status_code == 200
    assert client.get(COMPANIES, headers=headers).json()["data"][0]["can_resend_invitation"] is False
