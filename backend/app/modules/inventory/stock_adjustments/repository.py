"""Existing stock adjustments repository implementation."""
from __future__ import annotations
from typing import Any
from decimal import Decimal
from fastapi import HTTPException
from uuid import uuid4


class StockAdjustmentsRepositoryMixin:
    def _stock_adjustment(self, tenant: str, payload: dict[str, Any]) -> dict[str, Any]:
        replay = self._workflow_replay(tenant, "inventory.stock_adjustments.create", payload)
        if replay:
            return replay
        product_id = str(payload.get("product_id", "")); warehouse_id = str(payload.get("warehouse_id", ""))
        self._require_product(tenant, product_id); self._require_warehouse(tenant, warehouse_id)
        actual = self._decimal(payload.get("actual_quantity"), "actual_quantity", minimum=Decimal("0"))
        reason = self._movement_text(payload.get("reason"), "reason")
        if not reason:
            raise HTTPException(422, "reason is required")
        key = (tenant, product_id, warehouse_id); before = self._balances.get(key, Decimal("0")); delta = actual - before
        if actual < self._reserved.get(key, Decimal("0")):
            raise HTTPException(409, "Physical count cannot be lower than reserved stock")
        self._apply_deltas(tenant, {(product_id, warehouse_id): delta})
        now = self._now(); movement_id = str(uuid4())
        entry = {"product_id": product_id, "warehouse_id": warehouse_id, "signed_quantity": float(delta), "previous_stock": float(before), "updated_stock": float(actual)}
        row = {"id": movement_id, "tenant_id": tenant, "movement_type": "adjustment", "items": [{"product_id": product_id, "warehouse_id": warehouse_id, "quantity_delta": float(delta)}], "source_module": "inventory", "source_type": "adjustment", "source_record_id": payload.get("source_record_id"), "document_number": payload.get("document_number"), "remark": reason, "reason": reason, "actual_quantity": float(actual), "quantity_delta": float(delta), "previous_stock": float(before), "updated_stock": float(actual), "status": "posted", "created_at": now, "created_by": payload.get("_actor_id"), "ledger_entries": [entry], "cancelled_at": None}
        self._movements[(tenant, movement_id)] = row
        self._remember_workflow(tenant, "inventory.stock_adjustments.create", payload, "movement", movement_id)
        self._record_history(tenant, "stock_movement", movement_id, "inventory.stock_adjustments.create", "physical_count_adjusted", None, self._public(row))
        return self._envelope("inventory.stock_adjustments.create", item=self._public(row))
