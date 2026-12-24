"""Tenant-safe orchestration; domain persistence is supplied by the host."""

from __future__ import annotations

from .schemas import JsonObject

from typing import Any

from .contracts import (
    AuthenticationRequired,
    AuthorizationDenied,
    InventoryAuditPort,
    InventoryBackendPort,
    InventoryPolicyPort,
    SettingsActor,
    contains_client_tenant_id,
)


class InventoryService:
    def __init__(
        self,
        *,
        backend: InventoryBackendPort,
        policy: InventoryPolicyPort,
        audit: InventoryAuditPort,
    ) -> None:
        self.backend = backend
        self.policy = policy
        self.audit = audit

    async def receive_purchase_stock(
        self,
        *,
        actor: SettingsActor,
        purchase_order_id: str,
        items: list[dict[str, Any]],
        idempotency_key: str | None = None,
    ) -> Any:
        """Inventory handoff called by Purchase after its receipt is accepted."""
        return await self.execute(
            "inventory.stock_movements.stock_in.create",
            actor=actor,
            payload={
                "items": items,
                "source_module": "purchase",
                "source_record_id": purchase_order_id,
                "idempotency_key": idempotency_key,
            },
        )

    async def fulfill_sales_stock(
        self,
        *,
        actor: SettingsActor,
        sales_order_id: str,
        items: list[dict[str, Any]],
        idempotency_key: str | None = None,
    ) -> Any:
        """Consume stock for Sales fulfillment; Sales still owns the order."""
        return await self.execute(
            "inventory.stock_movements.stock_out.create",
            actor=actor,
            payload={
                "items": items,
                "source_module": "sales",
                "source_record_id": sales_order_id,
                "idempotency_key": idempotency_key,
            },
        )

    async def consume_project_materials(
        self,
        *,
        actor: SettingsActor,
        project_id: str,
        items: list[dict[str, Any]],
        idempotency_key: str | None = None,
    ) -> Any:
        """Consume stock for a Projects-owned material issue."""
        return await self.execute(
            "inventory.stock_movements.stock_out.create",
            actor=actor,
            payload={
                "items": items,
                "source_module": "projects",
                "source_record_id": project_id,
                "idempotency_key": idempotency_key,
            },
        )

    async def check_stock_availability(
        self,
        *,
        actor: SettingsActor,
        product_id: str,
        warehouse_id: str | None = None,
    ) -> Any:
        query = {"product_id": product_id}
        if warehouse_id:
            query["warehouse_id"] = warehouse_id
        return await self.execute(
            "inventory.stock_levels.availability.read",
            actor=actor,
            query=query,
        )

    async def reserve_stock(
        self,
        *,
        actor: SettingsActor,
        product_id: str,
        warehouse_id: str,
        quantity: float,
        related_module: str,
        reference_id: str,
    ) -> Any:
        """Reserve available hardware for Sales, Projects, or another owner module."""
        return await self.execute(
            "inventory.reservations.create",
            actor=actor,
            payload={"product_id": product_id, "warehouse_id": warehouse_id, "quantity": quantity, "related_module": related_module, "reference_id": reference_id},
        )

    async def release_stock_reservation(self, *, actor: SettingsActor, reservation_id: str) -> Any:
        """Release a prior cross-module reservation; repeated release is safe."""
        return await self.execute(
            "inventory.reservations.release",
            actor=actor,
            resource_id=reservation_id,
            payload={},
        )

    async def adjust_physical_count(
        self,
        *,
        actor: SettingsActor,
        product_id: str,
        warehouse_id: str,
        actual_quantity: float,
        reason: str,
        source_record_id: str | None = None,
    ) -> Any:
        """Apply a physical count from an approved Inventory count workflow."""
        return await self.execute(
            "inventory.stock_adjustments.create",
            actor=actor,
            payload={"product_id": product_id, "warehouse_id": warehouse_id, "actual_quantity": actual_quantity, "reason": reason, "source_record_id": source_record_id},
        )

    async def list_low_stock_for_dashboard(self, *, actor: SettingsActor) -> Any:
        """Read Inventory low-stock results for the Dashboard aggregation layer."""
        return await self.execute(
            "inventory.stock_levels.low_stock.list",
            actor=actor,
        )

    async def execute(
        self,
        operation: str,
        *,
        actor: SettingsActor | None,
        resource_id: str | None = None,
        payload: JsonObject | None = None,
        query: dict[str, str] | None = None,
    ) -> Any:
        tracked = getattr(self.audit, "track", None)
        if tracked is None:
            return await self._execute(
                operation,
                actor=actor,
                resource_id=resource_id,
                payload=payload,
                query=query,
            )
        async with tracked(
            module="inventory",
            operation=operation,
            actor_id=actor.subject_id if actor else None,
            tenant_id=actor.tenant_id if actor else None,
            entity_id=resource_id,
            metadata={"query": query or {}},
        ):
            return await self._execute(
                operation,
                actor=actor,
                resource_id=resource_id,
                payload=payload,
                query=query,
            )

    async def _execute(
        self,
        operation: str,
        *,
        actor: SettingsActor | None,
        resource_id: str | None,
        payload: JsonObject | None,
        query: dict[str, str] | None,
    ) -> Any:
        if actor is None:
            await self._record_security_event(actor, operation, "denied")
            raise AuthenticationRequired("Authentication is required")
        if not actor.tenant_id:
            await self._record_security_event(actor, operation, "denied")
            raise AuthorizationDenied("A tenant context is required")
        if contains_client_tenant_id(payload) or contains_client_tenant_id(query):
            await self._record_security_event(actor, operation, "denied")
            raise ValueError("tenant_id is derived from the authenticated context")

        tenant_id = actor.tenant_id
        scoped_resource_id = resource_id or (query or {}).get("warehouse_id")
        if not await self.policy.authorize(
            actor, operation, tenant_id=tenant_id, resource_id=scoped_resource_id
        ):
            await self._record_security_event(actor, operation, "denied")
            raise AuthorizationDenied("Permission denied")

        return await self.backend.execute(
            operation,
            actor=actor,
            tenant_id=tenant_id,
            resource_id=scoped_resource_id,
            payload=payload,
            query=query,
        )

    async def _record_security_event(
        self, actor: SettingsActor | None, operation: str, outcome: str
    ) -> None:
        emit = getattr(self.audit, "emit", None)
        if emit is not None:
            await emit(
                event_type=f"security.{outcome}",
                module="inventory",
                operation=operation,
                outcome=outcome,
                actor_id=actor.subject_id if actor else None,
                tenant_id=actor.tenant_id if actor else None,
            )
            return
        await self.audit.record_security_event(
            actor=actor, operation=operation, outcome=outcome
        )
