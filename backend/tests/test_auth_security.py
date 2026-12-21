from concurrent.futures import ThreadPoolExecutor
from threading import Event
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.tokens import decode_access_token
from app.main import app, settings
from app.modules.auth.session_service import SessionService
from app.modules.auth import rate_limits, services
from app.modules.auth.rate_limits import InMemoryRateLimits
from test_password_api import login_test_admin


AUTH = "/api/v1/auth"
NEW_PASSWORD = "Replacement-passphrase-91"


def second_session(user):
    tokens = SessionService(app.state.session_repository, settings).create_session(user)
    return {"Authorization": f"Bearer {tokens.access_token}"}, tokens.refresh_token


def refresh_payload(headers, token):
    claims = decode_access_token(headers["Authorization"].split()[1], settings)
    return {
        "user_id": claims["sub"], "tenant_id": claims["tenant_id"],
        "session_id": claims["sid"], "refresh_token": token,
    }


@pytest.mark.parametrize("operation", ["reset", "change"])
def test_password_update_invalidates_pending_mfa_and_all_sessions(operation):
    with TestClient(app) as client:
        headers = login_test_admin(client)
        email = str(settings.SUPER_ADMIN_EMAIL)
        user = app.state.user_repository.get_by_email(email)
        device, refresh = second_session(user)
        pending = app.state.mfa_challenge_repository.create(user.id, None, "verification", 5)
        other_token = app.state.action_token_repository.issue(user.id, None, "invitation", 60)
        if operation == "reset":
            token = app.state.action_token_repository.issue(user.id, None, "password_reset", 15)
            payload = {"token": token, "password": NEW_PASSWORD}
        else:
            payload = {
                "current_password": settings.SUPER_ADMIN_PASSWORD.get_secret_value(),
                "new_password": NEW_PASSWORD,
            }
            failed = client.post(
                f"{AUTH}/password/change", headers=headers,
                json={**payload, "current_password": "incorrect"},
            )
            assert failed.status_code == 400
            assert app.state.mfa_challenge_repository.get_active(pending.id)

        response = client.post(f"{AUTH}/password/{operation}", headers=headers, json=payload)
        assert response.status_code == 200
        assert app.state.mfa_challenge_repository.get_active(pending.id) is None
        assert app.state.action_token_repository.consume(other_token, "invitation") is None
        assert app.state.user_repository.get_by_email(email).mfa_secret == user.mfa_secret
        for old_device in (headers, device):
            assert client.get(f"{AUTH}/me", headers=old_device).status_code == 401
        assert client.post(f"{AUTH}/refresh", json=refresh_payload(device, refresh)).status_code == 401


def test_logout_current_then_logout_all_devices():
    with TestClient(app) as client:
        first = login_test_admin(client)
        user = app.state.user_repository.get_by_email(str(settings.SUPER_ADMIN_EMAIL))
        second, second_refresh = second_session(user)
        third, third_refresh = second_session(user)
        assert client.post(f"{AUTH}/logout", headers=first).status_code == 200
        assert client.get(f"{AUTH}/me", headers=first).status_code == 401
        assert client.get(f"{AUTH}/me", headers=second).status_code == 200
        assert client.get(f"{AUTH}/me", headers=third).status_code == 200
        assert client.post(f"{AUTH}/logout-all", headers=second).status_code == 200
        for device, token in ((second, second_refresh), (third, third_refresh)):
            assert client.get(f"{AUTH}/me", headers=device).status_code == 401
            assert client.post(f"{AUTH}/refresh", json=refresh_payload(device, token)).status_code == 401


def test_rate_window_expires_and_concurrent_takes_are_bounded(monkeypatch):
    now = [0.0]
    monkeypatch.setattr(rate_limits, "monotonic", lambda: now[0])
    limits = InMemoryRateLimits()
    with ThreadPoolExecutor(max_workers=8) as workers:
        accepted = list(workers.map(lambda _: limits.take("identity", 5, 15), range(16)))
    assert sum(accepted) == 5
    assert limits.take("other", 5, 15)
    now[0] = 899.99
    assert not limits.take("identity", 5, 15)
    now[0] = 900.0
    assert limits.take("identity", 5, 15)
    assert "other" not in limits._buckets


@pytest.mark.parametrize("endpoint", ["setup", "reset"])
def test_password_ip_throttling_ignores_forwarded_headers(endpoint):
    with TestClient(app) as client:
        for index in range(6):
            response = client.post(
                f"{AUTH}/password/{endpoint}",
                json={"token": "invalid-token", "password": NEW_PASSWORD},
                headers={"X-Forwarded-For": f"192.0.2.{index + 1}"},
            )
            assert response.status_code == (400 if index < 5 else 429)


def test_forgot_password_limits_preserve_generic_response():
    with TestClient(app) as client:
        email = str(settings.SUPER_ADMIN_EMAIL)
        responses = [
            client.post(f"{AUTH}/password/forgot", json={"email": email.upper()})
            for _ in range(4)
        ]
        assert len(app.state.email_service.get_messages(email)) == 3
        for index in range(16):
            responses.append(client.post(
                f"{AUTH}/password/forgot", json={"email": f"unknown{index}@example.com"},
            ))
        responses.append(client.post(f"{AUTH}/password/forgot", json={"email": email}))
        assert all(result.status_code == 200 for result in responses)
        assert all(result.json() == responses[0].json() for result in responses)
        assert len(app.state.email_service.get_messages(email)) == 3
        events = app.state.audit_service.list_events(None)
        assert sum(event.action == "auth.password.forgot.throttled" for event in events) == 2


def test_password_change_limit_is_shared_across_devices():
    with TestClient(app) as client:
        first = login_test_admin(client)
        user = app.state.user_repository.get_by_email(str(settings.SUPER_ADMIN_EMAIL))
        second, _ = second_session(user)
        for index in range(6):
            response = client.post(
                f"{AUTH}/password/change", headers=first if index % 2 == 0 else second,
                json={"current_password": "incorrect", "new_password": NEW_PASSWORD},
            )
            assert response.status_code == (400 if index < 5 else 429)


def test_mfa_budget_spans_challenges_and_resets_after_success(monkeypatch):
    now = [0.0]
    monkeypatch.setattr(rate_limits, "monotonic", lambda: now[0])
    monkeypatch.setattr(services, "get_verified_totp_step", lambda secret, code: 100 if code == "123456" else None)
    with TestClient(app) as client:
        user = app.state.user_repository.get_by_email(str(settings.SUPER_ADMIN_EMAIL))
        challenges = app.state.mfa_challenge_repository

        def verify(code):
            challenge = challenges.create(user.id, None, "enrollment", 5)
            challenges.get_or_set_enrollment_secret(challenge.id, "test-secret")
            return client.post(
                f"{AUTH}/mfa/verify",
                json={"challenge_id": str(challenge.id), "code": code},
            )

        for _ in range(4):
            assert verify("999999").status_code == 401
        now[0] = 1.0
        assert verify("999999").status_code == 401
        blocked = verify("123456")
        assert blocked.status_code == 401
        assert blocked.json() == {"detail": "MFA verification failed"}
        assert any(
            event.action == "auth.mfa.verify.throttled" and event.actor_id == user.id
            for event in app.state.audit_service.list_events(None)
        )

        now[0] = 900.0
        assert verify("123456").status_code == 200
        assert not challenges.failures.blocked((None, user.id), 1)


def test_expired_invitation_and_reset_are_rejected_and_pruned():
    from app.modules.auth.action_tokens import InMemoryActionTokenRepository, hash_refresh_token

    repository = InMemoryActionTokenRepository()
    user_id = uuid4()
    invitation = repository.issue(user_id, None, "invitation", 60)
    reset = repository.issue(user_id, None, "password_reset", 60)
    for token in (invitation, reset):
        entry = repository._tokens[hash_refresh_token(token)]
        entry.expires_at = entry.expires_at.replace(year=2000)
    assert repository.consume(invitation, "invitation") is None
    assert repository.consume(reset, "password_reset") is None
    valid = repository.issue(user_id, None, "invitation", 60)
    assert set(repository._tokens) == {hash_refresh_token(valid)}


def test_password_reset_serializes_in_flight_mfa(monkeypatch):
    monkeypatch.setattr(services, "get_verified_totp_step", lambda *_: 100)
    with TestClient(app) as client:
        users = app.state.user_repository
        user = users.get_by_email(str(settings.SUPER_ADMIN_EMAIL))
        challenges = app.state.mfa_challenge_repository
        challenge = challenges.create(user.id, None, "enrollment", 5)
        challenges.get_or_set_enrollment_secret(challenge.id, "test-secret")
        token = app.state.action_token_repository.issue(user.id, None, "password_reset", 15)
        replaced = Event()
        finish_reset = Event()
        original = users.replace_password

        def pause_after_update(*args):
            result = original(*args)
            replaced.set()
            assert finish_reset.wait(5)
            return result

        monkeypatch.setattr(users, "replace_password", pause_after_update)
        with ThreadPoolExecutor(max_workers=2) as workers:
            reset = workers.submit(
                client.post, f"{AUTH}/password/reset",
                json={"token": token, "password": NEW_PASSWORD},
            )
            try:
                assert replaced.wait(5)
                verification = workers.submit(
                    client.post, f"{AUTH}/mfa/verify",
                    json={"challenge_id": str(challenge.id), "code": "123456"},
                )
            finally:
                finish_reset.set()
            assert reset.result(timeout=5).status_code == 200
            assert verification.result(timeout=5).status_code == 401
        assert app.state.user_repository.get_by_email(user.email).mfa_enabled is False


def test_auth_validation_does_not_expose_submitted_secrets(caplog):
    secret = "do-not-echo-secret"
    with TestClient(app) as client:
        headers = login_test_admin(client)
        payloads = {
            "login": {"email": "invalid", "password": secret},
            "mfa/verify": {"challenge_id": str(uuid4()), "code": secret},
            "refresh": {"session_id": "invalid", "refresh_token": secret},
            "password/setup": {"token": secret, "password": "short"},
            "password/reset": {"token": secret, "password": "short"},
            "password/change": {"current_password": secret, "new_password": "short"},
        }
        for endpoint, payload in payloads.items():
            response = client.post(f"{AUTH}/{endpoint}", headers=headers, json=payload)
            assert response.status_code == 422
            assert secret not in response.text
            for error in response.json()["detail"]:
                assert set(error) == {"type", "loc", "msg"}
                assert error["loc"][0] == "body"
        malformed = client.post(
            f"{AUTH}/login", content='{"password":"' + secret,
            headers={"Content-Type": "application/json"},
        )
        assert malformed.status_code == 422
        assert secret not in malformed.text
        assert secret not in caplog.text
        assert secret not in repr(app.state.audit_service.list_events(None))


def test_auth_audit_attributes_verified_actor_and_keeps_failed_login_anonymous():
    with TestClient(app) as client:
        email = str(settings.SUPER_ADMIN_EMAIL)
        user = app.state.user_repository.get_by_email(email)
        failed = client.post(f"{AUTH}/login", json={"email": email, "password": "wrong-pass"})
        assert failed.status_code == 401
        headers = login_test_admin(client)
        assert client.post(f"{AUTH}/logout", headers=headers).status_code == 200
        assert client.post(f"{AUTH}/logout-all", headers=headers).status_code == 401
        events = app.state.audit_service.list_events(None)
        by_action = {(event.action, event.outcome): event for event in events}
        assert by_action[("auth.login", "failure")].actor_id is None
        for action in ("auth.credentials_verified", "auth.mfa.enroll", "auth.login", "auth.logout"):
            assert by_action[(action, "success")].actor_id == user.id
        assert by_action[("auth.logout_all", "failure")].actor_id is None

