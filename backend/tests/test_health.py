import pytest
from fastapi.testclient import TestClient

from app.main import app, settings
from app.modules.auth.dependencies import get_auth_service
from app.modules.auth.enums import UserRole, UserStatus
from app.core.security import verify_password
from starlette.requests import Request


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_health_check(client):
    response = client.get("/api/v1/health")

    assert response.status_code == 200

    body = response.json()

    assert body["success"] is True
    assert body["data"]["status"] == "healthy"
    assert body["data"]["version"] == "1.0.0"


def test_swagger_documentation(client):
    assert client.get("/docs").status_code == 200


def test_openapi_schema(client):
    response = client.get("/openapi.json")

    assert response.status_code == 200
    assert "/api/v1/health" in response.json()["paths"]


def test_startup_super_admin(client):
    repository = app.state.user_repository

    user = repository.get_by_email(
        str(settings.SUPER_ADMIN_EMAIL)
    )

    assert user is not None
    assert user.role == UserRole.SUPER_ADMIN
    assert user.status == UserStatus.ACTIVE
    assert user.tenant_id is None
    assert user.mfa_enabled is False

    assert verify_password(
        settings.SUPER_ADMIN_PASSWORD.get_secret_value(),
        user.password_hash,
    )


def test_auth_service_dependency(client):
    repository = app.state.user_repository
    service = get_auth_service(repository)

    assert service.user_repository is repository