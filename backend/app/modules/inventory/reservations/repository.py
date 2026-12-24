"""Existing reservations repository implementation."""
from __future__ import annotations
from typing import Any
from decimal import Decimal
from fastapi import HTTPException
from uuid import uuid4


class ReservationsRepositoryMixin:
    def _reservations_operation(self, operation: str, tenant: str, reservation_id: str | None, payload: dict[str, Any], query: dict[str, str]) -> dict[str, Any]:
        if operation == "inventory.reservations.list":
            rows = [self._public(row) for (t, _), row in self._reservations.items() if t == tenant and (not query.get("status") or row["status"] == query["status"])]
            return self._envelope(operation, items=rows)
        if operation == "inventory.reservations.create":
            replay = self._workflow_replay(tenant, operation, payload)
            if replay:
                return replay
            product_id = str(payload.get("product_id", "")); warehouse_id = str(payload.get("warehouse_id", ""))
            product = self._require_product(tenant, product_id); self._require_warehouse(tenant, warehouse_id)
            if product.get("product_family", "hardware") != "hardware":
                raise HTTPException(422, "Only hardware stock can be reserved")
            quantity = self._decimal(payload.get("quantity"), "quantity", minimum=Decimal("0.00000001"))
            key = (tenant, product_id, warehouse_id)
            available = self._balances.get(key, Decimal("0")) - self._reserved.get(key, Decimal("0"))
            if quantity > available:
                raise HTTPException(409, "Reservation quantity exceeds available stock")
            row = {"id": str(uuid4()), "tenant_id": tenant, "product_id": product_id, "warehouse_id": warehouse_id, "quantity": float(quantity), "related_module": self._movement_text(payload.get("related_module"), "related_module"), "reference_id": self._movement_text(payload.get("reference_id"), "reference_id"), "status": "active", "created_at": self._now(), "created_by": payload.get("_actor_id"), "history": []}
            self._reservations[(tenant, row["id"])] = row
            self._remember_workflow(tenant, operation, payload, "reservation", row["id"])
            self._reserved[key] = self._reserved.get(key, Decimal("0")) + quantity
            self._balance_updated_at[key] = self._now()
            row["history"].append({"event": "reserved", "actor_id": payload.get("_actor_id"), "at": self._now(), "quantity": float(quantity)})
            self._append_reservation_movement(tenant, row, "stock_reserved", float(quantity), float(self._balances.get(key, Decimal("0"))), float(self._reserved[key] - quantity), float(self._reserved[key]))
            self._record_history(tenant, "reservation", row["id"], operation, "created", None, self._public(row))
            return self._envelope(operation, item=self._public(row))
        row = self._get_entity(self._reservations, tenant, reservation_id, "Reservation")
        if operation == "inventory.reservations.read":
            return self._envelope(operation, item=self._public(row))
        if operation == "inventory.reservations.release":
            if row["status"] != "active":
                return self._envelope(operation, item=self._public(row), replayed=True)
            key = (tenant, row["product_id"], row["warehouse_id"])
            before_reservation = self._public(row)
            qty = Decimal(str(row["quantity"]))
            self._reserved[key] = max(Decimal("0"), self._reserved.get(key, Decimal("0")) - qty)
            self._balance_updated_at[key] = self._now()
            row["status"] = "released"; row["released_at"] = self._now(); row["released_by"] = payload.get("_actor_id")
            row["history"].append({"event": "released", "actor_id": payload.get("_actor_id"), "at": row["released_at"], "quantity": row["quantity"]})
            self._append_reservation_movement(tenant, row, "stock_released", float(qty), float(self._balances.get(key, Decimal("0"))), float(self._reserved[key] + qty), float(self._reserved[key]))
            self._record_history(tenant, "reservation", reservation_id, operation, "released", before_reservation, self._public(row))
            return self._envelope(operation, item=self._public(row))
        raise HTTPException(404, "Unknown reservation operation")
