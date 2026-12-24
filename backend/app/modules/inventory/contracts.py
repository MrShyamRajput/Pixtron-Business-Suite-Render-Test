"""Host-neutral contracts for the Inventory module."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Protocol


@dataclass(frozen=True)
class SettingsActor:
    subject_id: str
    tenant_id: str


class AuthenticationRequired(Exception):
    pass


class AuthorizationDenied(Exception):
    pass


def contains_client_tenant_id(value: Any) -> bool:
    if isinstance(value, Mapping):
        return any(
            str(key).casefold() in {"tenant_id", "tenantid"}
            or contains_client_tenant_id(item)
            for key, item in value.items()
        )
    if isinstance(value, (list, tuple)):
        return any(contains_client_tenant_id(item) for item in value)
    return False


class InventoryBackendPort(Protocol):
    async def execute(
        self,
        operation: str,
        *,
        actor: SettingsActor,
        tenant_id: str,
        resource_id: str | None = None,
        payload: dict[str, Any] | None = None,
        query: dict[str, str] | None = None,
    ) -> Any: ...


class InventoryPolicyPort(Protocol):
    async def authorize(
        self,
        actor: SettingsActor,
        operation: str,
        *,
        tenant_id: str,
        resource_id: str | None = None,
    ) -> bool: ...


class InventoryAuditPort(Protocol):
    async def record_security_event(
        self, *, actor: SettingsActor | None, operation: str, outcome: str
    ) -> None: ...
