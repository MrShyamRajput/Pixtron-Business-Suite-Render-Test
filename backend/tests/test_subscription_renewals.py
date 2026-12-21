from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from uuid import UUID

import pyotp

from app.core.tokens import create_access_token, decode_access_token
from app.main import app, settings
from test_tenants import AUTH, PASSWORD, PLANS, onboard, platform, register, registration


SUBSCRIPTIONS = "/api/v1/subscriptions"
SUMMARY = f"{SUBSCRIPTIONS}/me"
REQUESTS = f"{SUMMARY}/renewal-requests"
REVIEW = f"{SUBSCRIPTIONS}/renewal-requests"
EMAIL = "owner@example.com"


def dates(start, expiry):
    return {"start_date": start.isoformat(), "expiry_date": expiry.isoformat()}


def login(client):
    return client.post(f"{AUTH}/login", json={"email": EMAIL, "password": PASSWORD})


def verify(client, challenge):
    user = app.state.user_repository.get_by_email(EMAIL)
    return client.post(f"{AUTH}/mfa/verify", json={
        "challenge_id": challenge, "code": pyotp.TOTP(user.mfa_secret).now(),
    })


def authenticated(response, step):
    assert response.status_code == 200
    tokens = response.json()
    assert tokens["next_step"] == step
    return {"Authorization": f"Bearer {tokens['access_token']}"}, tokens


def test_subscription_reporting_and_valid_renewal(platform):
    client, admin, plan = platform
    company = register(client, admin, registration(plan))
    owner, refresh = onboard(client, admin, company)
    module_id = next(row["id"] for row in client.get("/api/v1/module-registry", headers=admin).json()["data"]
                     if row["code"] == "crm")
    assert client.patch(f"{PLANS}/{plan}", headers=admin, json={
        "price": "2000.00", "billing_cycle": "monthly", "module_ids": [module_id],
    }).status_code == 200

    summary = client.get(SUMMARY, headers=owner).json()["data"]
    assert summary["plan"]["price"] == "2000.00"
    assert summary["plan"]["billing_cycle"] == "monthly"
    assert summary["remaining_days"] == 1
    assert summary["enabled_modules"][0]["id"] == module_id
    usage = client.get(f"{SUMMARY}/usage", headers=owner).json()["data"]
    assert usage["login_accounts_by_status"]["active"] == 1
    assert usage["active_sessions"] == usage["users_with_active_sessions"] == 1
    assert usage["configured_module_count"] == 1
    assert client.get(f"{SUMMARY}/billing-history", headers=owner).json()["data"] == {
        "records": [], "source_status": "unavailable",
    }

    with ThreadPoolExecutor(max_workers=2) as executor:
        attempts = list(executor.map(lambda _: client.post(REQUESTS, headers=owner), range(2)))
    assert sorted(response.status_code for response in attempts) == [201, 409]
    record = next(response.json()["data"] for response in attempts if response.status_code == 201)
    request_id = record["id"]
    review = f"{REVIEW}/{request_id}"
    assert client.get(f"{REQUESTS}/{request_id}", headers=owner).status_code == 200
    assert client.get(REVIEW, headers=owner).status_code == 403
    assert client.post(f"{review}/reject", headers=owner).status_code == 403

    second_company = register(client, admin, registration(plan, "second@example.com"))
    other, _ = onboard(client, admin, second_company, "second@example.com")
    assert client.get(f"{REQUESTS}/{request_id}", headers=other).status_code == 404
    assert client.get(REQUESTS, headers=other).json()["total"] == 0
    today = datetime.now(UTC).date()
    assert client.post(f"{review}/approve", headers=admin, json=dates(today, today)).status_code == 422
    extension = dates(today, today + timedelta(days=30))
    assert client.post(f"{review}/approve", headers=admin, json={
        **extension, "plan_id": plan,
    }).status_code == 422
    with ThreadPoolExecutor(max_workers=2) as executor:
        decisions = list(executor.map(
            lambda _: client.post(f"{review}/approve", headers=admin, json=extension), range(2),
        ))
    assert sorted(response.status_code for response in decisions) == [200, 409]
    result = client.get(review, headers=admin).json()["data"]
    assert result["status"] == "approved"
    assert result["approved_assignment"] == {"plan_id": plan, **extension}
    assert client.get(REQUESTS, headers=owner, params={"status": "approved"}).json()["total"] == 1
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 200

    audit = client.get("/api/v1/audit/events", headers=admin, params={
        "resource_id": request_id, "tenant_id": refresh["tenant_id"],
    }).json()["data"]
    assert {"success", "failure"} <= {event["outcome"] for event in audit}


def test_manual_assignment_makes_renewal_stale_and_rejection_releases_pending_slot(platform):
    client, admin, plan = platform
    body = registration(plan)
    company = register(client, admin, body)
    owner, _ = onboard(client, admin, company)
    record = client.post(REQUESTS, headers=owner).json()["data"]
    review = f"{REVIEW}/{record['id']}"
    assert client.put(f"{company}/subscription", headers=admin, json=body["subscription"]).status_code == 200
    today = datetime.now(UTC).date()
    assert client.post(f"{review}/approve", headers=admin, json=dates(
        today, today + timedelta(days=30),
    )).status_code == 409
    assert client.get(review, headers=admin).json()["data"]["status"] == "pending"
    assert client.post(f"{review}/reject", headers=admin).json()["data"]["status"] == "rejected"
    assert client.post(f"{review}/reject", headers=admin).status_code == 409
    assert client.post(REQUESTS, headers=owner).status_code == 201


def test_expired_company_renewal_session_isolation(platform, totp_clock):
    client, admin, plan = platform
    company = register(client, admin, registration(plan))
    owner, old_refresh = onboard(client, admin, company)
    today = datetime.now(UTC).date()
    expired = dates(today - timedelta(days=2), today - timedelta(days=1))
    assert client.put(f"{company}/subscription", headers=admin, json={
        "plan_id": plan, **expired,
    }).status_code == 200
    assert client.get(SUMMARY, headers=owner).status_code == 401

    totp_clock(30)
    challenge = login(client).json()["challenge_id"]
    restricted, tokens = authenticated(verify(client, challenge), "renewal_authenticated")
    assert tokens["refresh_token"] is None
    claims = decode_access_token(tokens["access_token"], settings, allow_renewal=True)
    refresh = {"session_id": claims["sid"], "user_id": claims["sub"],
               "tenant_id": claims["tenant_id"], "refresh_token": "invalid-renewal-refresh"}
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    summary = client.get(SUMMARY, headers=restricted).json()["data"]
    assert summary["status"] == "expired"
    assert summary["remaining_days"] == 0
    assert summary["enabled_modules"] == []
    for path in (company, f"{AUTH}/me", f"{AUTH}/sessions", f"{SUMMARY}/usage",
                 f"{SUMMARY}/billing-history", f"{SUMMARY}/modules", REVIEW,
                 "/api/v1/audit/events", "/api/v1/settings/security-policy", PLANS):
        assert client.get(path, headers=restricted).status_code == 401
    assert client.post(f"{AUTH}/logout-all", headers=restricted).status_code == 401
    record = client.post(REQUESTS, headers=restricted).json()["data"]
    review = f"{REVIEW}/{record['id']}"
    assert client.get(REQUESTS, headers=restricted).json()["total"] == 1
    assert client.get(f"{REQUESTS}/{record['id']}", headers=restricted).status_code == 200
    assert client.post(f"{AUTH}/logout", headers=restricted).status_code == 200
    assert client.get(SUMMARY, headers=restricted).status_code == 401

    totp_clock(30)
    restricted, tokens = authenticated(verify(client, login(client).json()["challenge_id"]), "renewal_authenticated")
    pending_mfa = login(client).json()["challenge_id"]
    new_validity = dates(today, today + timedelta(days=30))
    assert client.post(f"{review}/approve", headers=admin, json={
        "expiry_date": new_validity["expiry_date"],
    }).status_code == 422
    assert client.post(f"{review}/approve", headers=admin, json=dates(
        today + timedelta(days=2), today + timedelta(days=1),
    )).status_code == 422
    assert client.post(f"{review}/approve", headers=admin, json=new_validity).status_code == 200
    claims = decode_access_token(tokens["access_token"], settings, allow_renewal=True)
    refresh["session_id"] = claims["sid"]
    assert client.post(f"{AUTH}/refresh", json=refresh).status_code == 401
    assert client.post(f"{AUTH}/refresh", json=old_refresh).status_code == 401
    assert client.get(SUMMARY, headers=restricted).status_code == 401
    assert client.get(company, headers=restricted).status_code == 401

    totp_clock(30)
    assert verify(client, pending_mfa).status_code == 401
    fresh, tokens = authenticated(verify(client, login(client).json()["challenge_id"]), "authenticated")
    assert tokens["refresh_token"]
    assert client.get(company, headers=fresh).status_code == 200


def test_manual_restoration_does_not_promote_renewal_session(platform, totp_clock):
    client, admin, plan = platform
    body = registration(plan)
    company = register(client, admin, body)
    onboard(client, admin, company)
    today = datetime.now(UTC).date()
    assert client.put(f"{company}/subscription", headers=admin, json={
        "plan_id": plan, **dates(today - timedelta(days=2), today - timedelta(days=1)),
    }).status_code == 200
    totp_clock(30)
    restricted, tokens = authenticated(verify(client, login(client).json()["challenge_id"]), "renewal_authenticated")
    assert client.put(f"{company}/subscription", headers=admin, json=body["subscription"]).status_code == 200
    assert client.get(SUMMARY, headers=restricted).status_code == 401

    claims = decode_access_token(tokens["access_token"], settings, allow_renewal=True)
    access = create_access_token(UUID(claims["sub"]), UUID(claims["tenant_id"]), UUID(claims["sid"]), settings)
    assert client.get(company, headers={"Authorization": f"Bearer {access}"}).status_code == 401
    assert client.post(f"{AUTH}/refresh", json={
        "session_id": claims["sid"], "user_id": claims["sub"], "tenant_id": claims["tenant_id"],
        "refresh_token": "invalid-renewal-refresh",
    }).status_code == 401


def test_inactive_and_deleted_companies_cannot_use_renewal_access(platform, totp_clock):
    client, admin, plan = platform
    company = register(client, admin, registration(plan))
    onboard(client, admin, company)
    today = datetime.now(UTC).date()
    assert client.put(f"{company}/subscription", headers=admin, json={
        "plan_id": plan, **dates(today - timedelta(days=2), today - timedelta(days=1)),
    }).status_code == 200
    totp_clock(30)
    restricted, _ = authenticated(verify(client, login(client).json()["challenge_id"]), "renewal_authenticated")
    assert client.post(f"{company}/deactivate", headers=admin).status_code == 200
    assert login(client).status_code == 401
    assert client.get(SUMMARY, headers=restricted).status_code == 401
    assert client.delete(company, headers=admin).status_code == 200
    assert login(client).status_code == 401
    assert client.get(SUMMARY, headers=restricted).status_code == 401
