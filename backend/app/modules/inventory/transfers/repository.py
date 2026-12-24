"""Existing transfers repository implementation."""
from __future__ import annotations
from typing import Any
from decimal import Decimal
from fastapi import HTTPException
import copy
from uuid import uuid4


class TransfersRepositoryMixin:
    def _transfers_operation(self, operation: str, tenant: str, transfer_id: str | None, payload: dict[str, Any], query: dict[str, str]) -> dict[str, Any]:
        if operation == "inventory.transfers.list":
            rows = [self._transfer_public(row) for (t, _), row in self._transfers.items() if t == tenant]
            status = str(query.get("status", "")).casefold()
            search = str(query.get("search", "")).casefold()
            warehouse_id = query.get("warehouse_id")
            source_id = query.get("source_warehouse_id")
            destination_id = query.get("destination_warehouse_id")
            if status:
                rows = [row for row in rows if row["status"] == status]
            if warehouse_id:
                rows = [row for row in rows if warehouse_id in {row["source_warehouse_id"], row["destination_warehouse_id"]}]
            if source_id:
                rows = [row for row in rows if row["source_warehouse_id"] == source_id]
            if destination_id:
                rows = [row for row in rows if row["destination_warehouse_id"] == destination_id]
            if search:
                rows = [row for row in rows if search in " ".join(str(row.get(k, "")) for k in ("transfer_number", "source_warehouse_name", "destination_warehouse_name", "notes")).casefold()]
            rows, pagination = self._sort_and_page(rows, query, allowed_sort={"created_at", "transfer_number", "status"}, default_order="desc")
            return self._envelope(operation, items=rows, pagination=pagination)
        if operation == "inventory.transfers.create":
            replay = self._workflow_replay(tenant, operation, payload)
            if replay:
                return replay
            source_id = str(payload.get("source_warehouse_id", "")).strip()
            destination_id = str(payload.get("destination_warehouse_id", "")).strip()
            self._require_warehouse(tenant, source_id)
            self._require_warehouse(tenant, destination_id)
            if source_id == destination_id:
                raise HTTPException(422, "Transfer source and destination warehouses must differ")
            raw_items = payload.get("items")
            if not isinstance(raw_items, list) or not raw_items:
                raise HTTPException(422, "items must be a non-empty array")
            items, deltas = [], {}
            seen_products: set[str] = set()
            for raw in raw_items:
                if not isinstance(raw, dict):
                    raise HTTPException(422, "Each transfer item must be an object")
                product_id = str(raw.get("product_id", "")).strip()
                if product_id in seen_products:
                    raise HTTPException(422, "Each product may appear only once in a transfer")
                seen_products.add(product_id)
                product = self._require_product(tenant, product_id)
                if product.get("product_family", "hardware") != "hardware":
                    raise HTTPException(422, "Only hardware products can be transferred")
                quantity = self._decimal(raw.get("quantity"), "quantity", minimum=Decimal("0.00000001"))
                key = (product_id, source_id)
                deltas[key] = deltas.get(key, Decimal("0")) - quantity
                items.append({"product_id": product_id, "quantity": float(quantity), "received_quantity": 0.0})
            for (product_id, warehouse_id), delta in deltas.items():
                if self._balances.get((tenant, product_id, warehouse_id), Decimal("0")) + delta < self._reserved.get((tenant, product_id, warehouse_id), Decimal("0")):
                    raise HTTPException(409, "Transfer quantity exceeds available stock")
            now = self._now()
            transfer_id = str(uuid4())
            source = self._warehouses[(tenant, source_id)]
            destination = self._warehouses[(tenant, destination_id)]
            transfer = {"id": transfer_id, "tenant_id": tenant, "transfer_number": str(payload.get("transfer_number") or f"TR-{now[:10].replace('-', '')}-{transfer_id[:8].upper()}"), "source_warehouse_id": source_id, "source_warehouse_name": source["name"], "destination_warehouse_id": destination_id, "destination_warehouse_name": destination["name"], "transfer_date": payload.get("transfer_date"), "notes": payload.get("notes"), "items": items, "status": "in_transit", "created_at": now, "created_by": payload.get("_actor_id"), "history": []}
            entries = []
            for line in items:
                key = (tenant, line["product_id"], source_id)
                before = self._balances.get(key, Decimal("0"))
                entries.append({"product_id": line["product_id"], "warehouse_id": source_id, "source_warehouse_id": source_id, "destination_warehouse_id": destination_id, "signed_quantity": -line["quantity"], "previous_stock": float(before), "updated_stock": float(before - Decimal(str(line["quantity"])) )})
            self._apply_deltas(tenant, deltas)
            transfer["history"].append({"event": "dispatched", "actor_id": payload.get("_actor_id"), "at": now, "items": copy.deepcopy(items)})
            self._transfers[(tenant, transfer_id)] = transfer
            self._remember_workflow(tenant, operation, payload, "transfer", transfer_id)
            self._append_ui_movement(tenant, transfer, "transfer_out", entries, "Transfer dispatched")
            self._record_history(tenant, "transfer", transfer_id, operation, "dispatched", None, self._transfer_public(transfer))
            return self._envelope(operation, item=self._transfer_public(transfer))
        transfer = self._get_entity(self._transfers, tenant, transfer_id, "Transfer")
        if operation == "inventory.transfers.read":
            return self._envelope(operation, item=self._transfer_public(transfer))
        if operation == "inventory.transfers.receive":
            replay = self._workflow_replay(tenant, operation, {**payload, "transfer_id": transfer["id"]})
            if replay:
                return replay
            if transfer["status"] not in {"in_transit", "partially_received"}:
                raise HTTPException(409, "Only in-transit transfers can be received")
            requested = payload.get("items")
            quantities: dict[str, Decimal] = {}
            if requested is None:
                requested = [{"product_id": row["product_id"], "quantity": row["quantity"] - row["received_quantity"]} for row in transfer["items"]]
            if not isinstance(requested, list) or not requested:
                raise HTTPException(422, "items must be a non-empty array")
            before_transfer = self._transfer_public(transfer)
            for raw in requested:
                product_id = str(raw.get("product_id", ""))
                quantity = self._decimal(raw.get("quantity"), "quantity", minimum=Decimal("0.00000001"))
                line = next((row for row in transfer["items"] if row["product_id"] == product_id), None)
                if line is None:
                    raise HTTPException(422, "Received product is not part of this transfer")
                remaining = Decimal(str(line["quantity"])) - Decimal(str(line["received_quantity"]))
                if quantity > remaining:
                    raise HTTPException(409, "Received quantity exceeds the outstanding transfer quantity")
                quantities[product_id] = quantities.get(product_id, Decimal("0")) + quantity
            deltas = {(product_id, transfer["destination_warehouse_id"]): quantity for product_id, quantity in quantities.items()}
            entries = []
            for product_id, quantity in quantities.items():
                key = (tenant, product_id, transfer["destination_warehouse_id"])
                before = self._balances.get(key, Decimal("0"))
                entries.append({"product_id": product_id, "warehouse_id": transfer["destination_warehouse_id"], "source_warehouse_id": transfer["source_warehouse_id"], "destination_warehouse_id": transfer["destination_warehouse_id"], "signed_quantity": float(quantity), "previous_stock": float(before), "updated_stock": float(before + quantity)})
            self._apply_deltas(tenant, deltas)
            for line in transfer["items"]:
                line["received_quantity"] = float(Decimal(str(line["received_quantity"])) + quantities.get(line["product_id"], Decimal("0")))
            remaining = any(Decimal(str(line["received_quantity"])) < Decimal(str(line["quantity"])) for line in transfer["items"])
            transfer["status"] = "partially_received" if remaining else "completed"
            now = self._now()
            transfer["history"].append({"event": "received", "actor_id": payload.get("_actor_id"), "at": now, "items": copy.deepcopy(requested)})
            self._append_ui_movement(tenant, transfer, "transfer_in", entries, "Transfer received")
            self._record_history(tenant, "transfer", transfer_id, operation, "received", before_transfer, self._transfer_public(transfer))
            result = self._envelope(operation, item=self._transfer_public(transfer))
            self._remember_workflow(tenant, operation, {**payload, "transfer_id": transfer["id"]}, "transfer", transfer_id)
            return result
        if operation == "inventory.transfers.cancel":
            replay = self._workflow_replay(tenant, operation, {**payload, "transfer_id": transfer["id"]})
            if replay:
                return replay
            if transfer["status"] not in {"in_transit", "partially_received"}:
                raise HTTPException(409, "Only transfers with outstanding quantities can be cancelled")
            before_transfer = self._transfer_public(transfer)
            deltas, entries = {}, []
            for line in transfer["items"]:
                remaining = Decimal(str(line["quantity"])) - Decimal(str(line["received_quantity"]))
                if remaining <= 0:
                    continue
                source_key = (tenant, line["product_id"], transfer["source_warehouse_id"])
                before = self._balances.get(source_key, Decimal("0"))
                deltas[(line["product_id"], transfer["source_warehouse_id"])] = deltas.get((line["product_id"], transfer["source_warehouse_id"]), Decimal("0")) + remaining
                entries.append({"product_id": line["product_id"], "warehouse_id": transfer["source_warehouse_id"], "source_warehouse_id": transfer["source_warehouse_id"], "destination_warehouse_id": transfer["destination_warehouse_id"], "signed_quantity": float(remaining), "previous_stock": float(before), "updated_stock": float(before + remaining)})
            self._apply_deltas(tenant, deltas)
            transfer["status"] = "cancelled"
            transfer["cancel_reason"] = payload.get("reason")
            now = self._now()
            transfer["history"].append({"event": "cancelled", "actor_id": payload.get("_actor_id"), "at": now, "reason": payload.get("reason")})
            self._append_ui_movement(tenant, transfer, "transfer_cancel", entries, "Outstanding transfer quantity returned")
            self._record_history(tenant, "transfer", transfer_id, operation, "cancelled", before_transfer, self._transfer_public(transfer))
            result = self._envelope(operation, item=self._transfer_public(transfer))
            self._remember_workflow(tenant, operation, {**payload, "transfer_id": transfer["id"]}, "transfer", transfer_id)
            return result
        raise HTTPException(404, "Unknown transfer operation")

    @classmethod
    def _transfer_public(cls, row: dict[str, Any]) -> dict[str, Any]:
        result = cls._public(row)
        result.update({
            "transferId": row.get("id"),
            "transferNumber": row.get("transfer_number"),
            "sourceWarehouseId": row.get("source_warehouse_id"),
            "sourceWarehouseName": row.get("source_warehouse_name"),
            "destinationWarehouseId": row.get("destination_warehouse_id"),
            "destinationWarehouseName": row.get("destination_warehouse_name"),
            "transferDate": row.get("transfer_date"),
            "createdBy": row.get("created_by"),
            "createdAt": row.get("created_at"),
        })
        result["items"] = []
        for line in row.get("items", []):
            item = dict(line)
            item.update({"productId": line.get("product_id"), "requestedQty": line.get("quantity"), "receivedQty": line.get("received_quantity")})
            result["items"].append(item)
        return result
