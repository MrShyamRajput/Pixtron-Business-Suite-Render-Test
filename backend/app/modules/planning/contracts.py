from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol


class AuthenticationRequired(Exception):
    pass


class AuthorizationDenied(Exception):
    pass


class PlanningDatabaseUnavailable(ConnectionError):
    """Reserved repository exception for a future approved adapter."""


@dataclass(frozen=True)
class SettingsActor:
    subject_id: str
    tenant_id: str


class PlanningBackendPort(Protocol):
    async def execute(self, operation: str, *, actor: SettingsActor, tenant_id: str,
                      resource_id: str | None = None, payload: dict[str, Any] | None = None,
                      query: dict[str, str] | None = None) -> Any: ...


class PlanningPolicyPort(Protocol):
    async def authorize(self, actor: SettingsActor, operation: str, *, tenant_id: str,
                        resource_id: str | None = None) -> bool: ...


class PlanningAuditPort(Protocol):
    async def record_security_event(self, *, actor: SettingsActor | None,
                                    operation: str, outcome: str) -> None: ...


class PlanningIntegrationPort(Protocol):
    async def dispatch(self, target_module: str, operation: str, *, actor: SettingsActor,
                       tenant_id: str, payload: dict[str, Any]) -> Any: ...


def contains_client_tenant_id(value):
    if isinstance(value, dict):
        return any(str(key).casefold() in {"tenant_id", "tenantid"} or contains_client_tenant_id(item)
                   for key, item in value.items())
    if isinstance(value, (list, tuple)):
        return any(contains_client_tenant_id(item) for item in value)
    return False
