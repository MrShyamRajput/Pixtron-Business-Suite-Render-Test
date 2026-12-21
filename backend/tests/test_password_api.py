from fastapi.testclient import TestClient

from app.main import app
from app.core.config import get_settings
from app.core.security import verify_password
from uuid import uuid4
from app.modules.auth.models import User
from app.modules.auth.enums import UserRole, UserStatus
from app.modules.auth.router import get_profile
import pyotp
from urllib.parse import urlparse, parse_qs


def test_auth_profile_returns_only_the_authenticated_employee_link():
    employee_id = uuid4()
    user = User(
        name="Linked Employee",
        email="linked.employee@example.test",
        role=UserRole.EMPLOYEE,
        tenant_id=uuid4(),
        employee_id=employee_id,
        status=UserStatus.ACTIVE,
        mfa_enabled=True,
    )

    profile = get_profile(user)["data"]

    assert profile["employee_id"] == employee_id


def test_forgot_and_reset_password_api():
    settings = get_settings()
    email = str(settings.SUPER_ADMIN_EMAIL)
    new_password = "NewTestPassword@123"

    with TestClient(app) as client:

        response = client.post(
            "/api/v1/auth/password/forgot",
            json={"email": email},
        )

        assert response.status_code == 200

        messages = app.state.email_service.get_messages(email)
        assert len(messages) == 1

        token = messages[-1].body.split(": ", 1)[1]

        response = client.post(
            "/api/v1/auth/password/reset",
            json={
                "token": token,
                "password": new_password,
            },
        )

        assert response.status_code == 200

        user = app.state.user_repository.get_by_email(email)

        assert verify_password(
            new_password,
            user.password_hash,
        )

        # Reject reused reset token
        response = client.post(
            "/api/v1/auth/password/reset",
            json={
                "token": token,
                "password": new_password,
            },
        )

        assert response.status_code == 400


def test_password_setup_api():
    with TestClient(app) as client:
        user = app.state.user_repository.create(
            User(
                name="Test Company Admin",
                email="companyadmin@example.com",
                role=UserRole.COMPANY_ADMIN,
                tenant_id=uuid4(),
                status=UserStatus.INVITED,
            )
        )

        token = app.state.action_token_repository.issue(
            user.id,
            user.tenant_id,
            "invitation",
            1440,
        )

        payload = {
            "token": token,
            "password": "CompanyAdmin@123",
        }

        response = client.post(
            "/api/v1/auth/password/setup",
            json=payload,
        )

        assert response.status_code == 200

        stored = app.state.user_repository.get_by_id(
            user.id,
            user.tenant_id,
        )

        assert stored.status == UserStatus.ACTIVE

        assert verify_password(
            payload["password"],
            stored.password_hash,
        )

        # Reject invitation token reuse
        response = client.post(
            "/api/v1/auth/password/setup",
            json=payload,
        )

        assert response.status_code == 400

def login_test_admin(client):
    settings = get_settings()

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": str(settings.SUPER_ADMIN_EMAIL),
            "password": settings.SUPER_ADMIN_PASSWORD.get_secret_value(),
        },
    )

    assert response.status_code == 200

    challenge_id = response.json()["challenge_id"]

    response = client.post(
        "/api/v1/auth/mfa/enroll",
        json={"challenge_id": challenge_id},
    )

    assert response.status_code == 200

    uri = response.json()["provisioning_uri"]
    secret = parse_qs(urlparse(uri).query)["secret"][0]

    response = client.post(
        "/api/v1/auth/mfa/verify",
        json={
            "challenge_id": challenge_id,
            "code": pyotp.TOTP(secret).now(),
        },
    )

    assert response.status_code == 200

    return {
        "Authorization": f"Bearer {response.json()['access_token']}"
    }


def test_change_password_api():
    with TestClient(app) as client:
        headers = login_test_admin(client)

        response = client.post(
            "/api/v1/auth/password/change",
            headers=headers,
            json={
                "current_password": (
                    get_settings()
                    .SUPER_ADMIN_PASSWORD.get_secret_value()
                ),
                "new_password": "ChangedPassword@987654",
            },
        )

        assert response.status_code == 200

        # Old session must be revoked
        response = client.get(
            "/api/v1/auth/me",
            headers=headers,
        )

        assert response.status_code == 401


def test_logout_all_api():
    with TestClient(app) as client:
        headers = login_test_admin(client)

        response = client.post(
            "/api/v1/auth/logout-all",
            headers=headers,
        )

        assert response.status_code == 200

        response = client.get(
            "/api/v1/auth/me",
            headers=headers,
        )

        assert response.status_code == 401
