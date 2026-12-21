import importlib
import smtplib
import ssl
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import app
from app.shared import email_service
from app.shared.email_service import EmailDeliveryError, SMTPEmailService
from test_password_api import login_test_admin
from test_tenants import AUTH, COMPANIES, PLANS, register, registration


def smtp_settings(**overrides):
    values = {
        "EMAIL_BACKEND": "smtp",
        "SMTP_USERNAME": "sender@example.com",
        "SMTP_PASSWORD": "unit-test-smtp-credential",
        "SMTP_FROM_EMAIL": "sender@example.com",
        "EMAIL_LINK_BASE_URL": "https://pixtron.example.com",
        "JWT_SECRET_KEY": "unit-test-key",
    }
    return Settings(_env_file=None, **(values | overrides))


def test_starttls_verifies_peer_before_authentication(monkeypatch):
    transport = Mock()
    transport.send_message.return_value = {}
    connect = Mock(return_value=transport)
    monkeypatch.setattr(email_service.smtplib, "SMTP", connect)
    SMTPEmailService(smtp_settings()).send("recipient@example.com", "Test", "Test body")

    assert [call[0] for call in transport.method_calls] == [
        "ehlo", "starttls", "ehlo", "login", "send_message", "close",
    ]
    context = transport.starttls.call_args.kwargs["context"]
    assert context.check_hostname
    assert context.verify_mode == ssl.CERT_REQUIRED
    assert connect.call_args.args == ("smtp.gmail.com", 587)
    assert transport.send_message.call_args.args[0]["To"] == "recipient@example.com"


def test_failed_tls_prevents_login_and_clears_provider_error(monkeypatch):
    transport = Mock()
    transport.starttls.side_effect = smtplib.SMTPException("private provider detail")
    monkeypatch.setattr(email_service.smtplib, "SMTP", Mock(return_value=transport))
    with pytest.raises(EmailDeliveryError, match="^Email delivery failed$") as error:
        SMTPEmailService(smtp_settings()).send("recipient@example.com", "Test", "payload")
    assert error.value.__suppress_context__
    transport.login.assert_not_called()
    transport.send_message.assert_not_called()


def test_missing_smtp_secrets_fail_before_connecting(monkeypatch):
    connect = Mock()
    monkeypatch.setattr(email_service.smtplib, "SMTP", connect)
    with pytest.raises(RuntimeError, match="username, and password"):
        SMTPEmailService(smtp_settings(SMTP_PASSWORD=""))
    connect.assert_not_called()


@pytest.fixture
def smtp_api(monkeypatch):
    transport = Mock()
    transport.send_message.return_value = {}
    monkeypatch.setattr(email_service.smtplib, "SMTP", Mock(return_value=transport))
    main = importlib.import_module("app.main")
    monkeypatch.setattr(main, "create_email_service", lambda _: SMTPEmailService(smtp_settings()))
    with TestClient(app) as client:
        yield client, transport


def test_smtp_invitation_failure_can_retry_activation_and_resend(smtp_api, monkeypatch):
    from datetime import UTC, datetime, timedelta
    from app.modules.tenants import services

    client, transport = smtp_api
    headers = login_test_admin(client)
    plan = client.post(PLANS, headers=headers, json={"name": "Standard"}).json()["data"]["id"]
    company = register(client, headers, registration(plan))
    failure = smtplib.SMTPDataError(451, b"private provider detail")
    transport.send_message.side_effect = failure
    activation = client.post(f"{company}/activate", headers=headers)
    assert activation.status_code == 503
    assert "private provider detail" not in activation.text
    assert client.get(company, headers=headers).json()["data"]["status"] == "inactive"

    transport.send_message.side_effect = None
    assert client.post(f"{company}/activate", headers=headers).status_code == 200
    assert len(client.get(COMPANIES, headers=headers).json()["data"]) == 1
    message = transport.send_message.call_args.args[0]
    assert message["To"] == "owner@example.com"
    assert "https://pixtron.example.com/docs#token=" in message.get_content()
    assert client.post(f"{company}/activate", headers=headers).status_code == 200
    assert transport.send_message.call_count == 2

    after_expiry = datetime.now(UTC) + timedelta(hours=25)

    class AfterExpiry(datetime):
        @classmethod
        def now(cls, tz=None):
            return after_expiry

    monkeypatch.setattr(services, "datetime", AfterExpiry)
    transport.send_message.side_effect = failure
    assert client.post(f"{company}/invitation/resend", headers=headers).status_code == 503
    transport.send_message.side_effect = None
    assert client.post(f"{company}/invitation/resend", headers=headers).status_code == 200
    replacement = transport.send_message.call_args.args[0]
    assert replacement.get_content() != message.get_content()


def test_reset_delivery_failure_preserves_generic_response_and_allows_retry(smtp_api):
    from app.main import settings

    client, transport = smtp_api
    email = str(settings.SUPER_ADMIN_EMAIL)
    transport.send_message.side_effect = smtplib.SMTPAuthenticationError(535, b"private details")
    failed = client.post(f"{AUTH}/password/forgot", json={"email": email})
    assert failed.status_code == 200
    unknown = client.post(f"{AUTH}/password/forgot", json={"email": "unknown@example.com"})
    assert unknown.json() == failed.json()
    failed_body = transport.send_message.call_args.args[0].get_content()
    old_token = failed_body.split("#token=", 1)[1].splitlines()[0]
    assert client.post(
        f"{AUTH}/password/reset", json={"token": old_token, "password": "New-test-passphrase-9"},
    ).status_code == 400
    transport.send_message.side_effect = None
    assert client.post(f"{AUTH}/password/forgot", json={"email": email}).json() == failed.json()
    body = transport.send_message.call_args.args[0].get_content()
    assert "https://pixtron.example.com/docs#token=" in body
    assert "/api/v1/auth/password/reset" in body
    current = body.split("#token=", 1)[1].splitlines()[0]
    assert client.post(
        f"{AUTH}/password/reset", json={"token": current, "password": "New-test-passphrase-9"},
    ).status_code == 200
