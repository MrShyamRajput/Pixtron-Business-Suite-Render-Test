from __future__ import annotations

from uuid import UUID

from fastapi import Depends, HTTPException, Request

from app.modules.auth.models import User
from app.modules.auth.dependencies import get_current_user
from app.modules.settings.dependencies import resolve_permission
from app.modules.settings.models import DataScope
from app.modules.settings.scopes import ResourceScope

from .catalog import permission_key
from .contracts import SettingsActor
from .repository import InMemoryInventoryBackend
from .router import create_inventory_router
from .service import InventoryService


class HostInventoryPolicy:
    """Inventory authorization through the host's current DRBAC grants."""

    def __init__(self, request: Request, user: User):
        self.request = request
        self.user = user

    async def authorize(
        self,
        actor: SettingsActor,
        operation: str,
        *,
        tenant_id: str,
        resource_id: str | None = None,
    ) -> bool:
        if self.user.tenant_id is None or str(self.user.tenant_id) != tenant_id:
            return False
        feature, action = permission_key(operation)
        access = resolve_permission(
            self.request, self.user, ("inventory", feature, action)
        )
        # This batch defines Company-scope Inventory access only. A narrower
        # scope must not be widened when Inventory's owner relationships exist.
        if DataScope.COMPANY not in access.scopes:
            raise HTTPException(403, "Company scope required")
        access.require(ResourceScope(tenant_id=self.user.tenant_id))
        return True


class HostInventoryAudit:
    """The route adapter writes events through the host audit service once."""

    async def record_security_event(
        self, *, actor: SettingsActor | None, operation: str, outcome: str
    ) -> None:
        # Host route auditing records both successful operations and failures.
        return None


def _service_for_request(request: Request, actor: SettingsActor) -> InventoryService:
    user = getattr(request.state, "audit_actor", None)
    if not isinstance(user, User):
        raise HTTPException(401, "Invalid or expired session")
    return InventoryService(
        backend=request.app.state.inventory_repository,
        policy=HostInventoryPolicy(request, user),
        audit=HostInventoryAudit(),
    )


def inventory_actor(request: Request) -> SettingsActor:
    user = getattr(request.state, "audit_actor", None)
    if not isinstance(user, User) or user.tenant_id is None:
        raise HTTPException(403, "Company account required")
    return SettingsActor(subject_id=str(user.id), tenant_id=str(user.tenant_id))


def inventory_audit(
    request: Request,
    operation: str,
    outcome: str,
    status_code: int,
    resource_id: str | None = None,
    result=None,
) -> None:
    user = getattr(request.state, "audit_actor", None)
    if not isinstance(user, User):
        return
    if resource_id is None and isinstance(result, dict):
        item = result.get("item") or result.get("data")
        if isinstance(item, dict) and isinstance(item.get("id"), (str, UUID)):
            resource_id = str(item["id"])
    try:
        target = UUID(str(resource_id)) if resource_id is not None else None
    except (TypeError, ValueError):
        target = None
    parts = operation.split(".")
    feature = parts[1] if len(parts) > 1 else "operation"
    resource_type = {
        "hardware_products": "product",
        "software_products": "product",
        "products": "product",
        "ui_warehouses": "warehouse",
        "warehouses": "warehouse",
        "stock_levels": "stock_level",
        "stock_movements": "stock_movement",
        "transfers": "inventory_transfer",
        "reservations": "stock_reservation",
        "stock_adjustments": "stock_adjustment",
        "summary": "inventory_summary",
    }.get(feature, "inventory_record")
    request.app.state.audit_service.record(
        action=operation,
        outcome=outcome,
        actor_id=user.id,
        tenant_id=user.tenant_id,
        module="inventory",
        feature=feature,
        resource_type=resource_type,
        resource_id=target,
        metadata={"http_status": status_code},
    )


def create_host_inventory_router():
    return create_inventory_router(
        actor_provider=inventory_actor,
        route_dependencies=[Depends(get_current_user)],
        operation_auditor=inventory_audit,
        service_provider=_service_for_request,
    )
