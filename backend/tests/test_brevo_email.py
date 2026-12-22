import json
from urllib.error import HTTPError
from unittest.mock import Mock

import pytest

from app.core.config import Settings
from app.shared import email_service
from app.shared.email_service import BrevoEmailService, EmailDeliveryError, create_email_service


def brevo_settings(**overrides):
    values = {
        "EMAIL_BACKEND": "brevo",
        "BREVO_API_KEY": "test-only-brevo-api-key",
        "BREVO_SENDER_EMAIL": "sender@example.com",
        "BREVO_SENDER_NAME": "Pixtron Test",
        "EMAIL_LINK_BASE_URL": "https://pixtron-frontend-test.onrender.com",
        "JWT_SECRET_KEY": "test-only-signing-key",
    }
    return Settings(_env_file=None, **(values | overrides))


def test_brevo_uses_transactional_email_api_and_text_content(monkeypatch):
    response = Mock()
    response.status = 201
    response.__enter__ = Mock(return_value=response)
    response.__exit__ = Mock(return_value=False)
    send = Mock(return_value=response)
    monkeypatch.setattr(email_service, "urlopen", send)

    BrevoEmailService(brevo_settings()).send(
        "recipient@example.com", "Invitation", "Setup token is private text"
    )

    request = send.call_args.args[0]
    assert request.full_url == "https://api.brevo.com/v3/smtp/email"
    assert request.get_header("Api-key") == "test-only-brevo-api-key"
    payload = json.loads(request.data)
    assert payload["sender"] == {"email": "sender@example.com", "name": "Pixtron Test"}
    assert payload["to"] == [{"email": "recipient@example.com"}]
    assert payload["subject"] == "Invitation"
    assert payload["htmlContent"] == "<pre>Setup token is private text</pre>"
    assert payload["textContent"] == "Setup token is private text"
    assert send.call_args.kwargs["timeout"] == 10


def test_brevo_provider_failure_is_generic_and_does_not_expose_details(monkeypatch):
    failure = HTTPError(
        "https://api.brevo.com/v3/smtp/email", 401, "private provider detail", {}, None
    )
    send = Mock(side_effect=failure)
    monkeypatch.setattr(email_service, "urlopen", send)

    with pytest.raises(EmailDeliveryError, match="^Email delivery failed$") as error:
        BrevoEmailService(brevo_settings()).send(
            "recipient@example.com", "Reset", "private token payload"
        )

    assert error.value.__suppress_context__
    assert "private provider detail" not in str(error.value)


def test_brevo_configuration_is_required_before_sending(monkeypatch):
    send = Mock()
    monkeypatch.setattr(email_service, "urlopen", send)

    with pytest.raises(RuntimeError, match="Brevo API key is required"):
        BrevoEmailService(brevo_settings(BREVO_API_KEY=""))
    with pytest.raises(RuntimeError, match="sender address is missing or invalid"):
        BrevoEmailService(brevo_settings(BREVO_SENDER_EMAIL=""))

    send.assert_not_called()


def test_email_factory_selects_brevo_from_environment_configuration():
    assert isinstance(create_email_service(brevo_settings()), BrevoEmailService)


def test_brevo_links_use_configured_email_base():
    service = BrevoEmailService(brevo_settings())
    assert service.setup_link("opaque-token") == (
        "https://pixtron-frontend-test.onrender.com/docs#token=opaque-token"
    )
    assert "/api/v1/auth/password/reset" in service.reset_body(
        "opaque-token", "/api/v1/auth/password/reset"
    )
