"""Host integration ports for Projects persistence, policy, and audit."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol


@dataclass(frozen=True)
class SettingsActor:
    """Minimal host-boundary identity; authentication remains owned by Auth."""

    subject_id: str
    tenant_id: str


class AuthenticationRequired(Exception):
    pass


class AuthorizationDenied(Exception):
    pass


def contains_client_tenant_id(value: Any) -> bool:
    if isinstance(value, dict):
        return any(
            str(key).casefold() in {"tenant_id", "tenantid"}
            or contains_client_tenant_id(item)
            for key, item in value.items()
        )
    if isinstance(value, (list, tuple)):
        return any(contains_client_tenant_id(item) for item in value)
    return False


class ProjectsBackendPort(Protocol):
    async def execute(self, operation: str, *, actor: SettingsActor, tenant_id: str,
                      resource_id: str | None = None, payload: dict[str, Any] | None = None,
                      query: dict[str, str] | None = None) -> Any: ...


class ProjectsPolicyPort(Protocol):
    async def authorize(self, actor: SettingsActor, operation: str, *, tenant_id: str,
                        resource_id: str | None = None) -> bool: ...


class ProjectsAuditPort(Protocol):
    async def record_security_event(self, *, actor: SettingsActor | None,
                                    operation: str, outcome: str) -> None: ...


class ProjectsIntegrationPort(Protocol):
    """Optional adapter for CRM, Sales, HR, Resources, Inventory, Finance,
    Documents, and Service APIs. Each module remains the owner of its records.
    """

    async def dispatch(self, target_module: str, operation: str, *, actor: SettingsActor,
                       tenant_id: str, payload: dict[str, Any]) -> Any: ...
