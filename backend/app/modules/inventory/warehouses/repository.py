"""Existing warehouses repository implementation."""
from __future__ import annotations
from typing import Any
from fastapi import HTTPException
from uuid import uuid4


class WarehousesRepositoryMixin:
    def _warehouses_operation(
        self,
        operation: str,
        tenant: str,
        record_id: str | None,
        payload: dict[str, Any],
        query: dict[str, str],
    ) -> dict[str, Any]:
        if operation == "inventory.warehouses.list":
            rows = [self._warehouse_public(tenant, row) for (t, _), row in self._warehouses.items() if t == tenant and not row["_archived"]]
            search = str(query.get("search", "")).strip().casefold()
            warehouse_type = str(query.get("warehouse_type", query.get("type", ""))).strip().casefold()
            location = str(query.get("location", "")).strip().casefold()
            status = str(query.get("status", "")).strip().lower()
            if search:
                rows = [row for row in rows if search in " ".join(str(row.get(key, "")) for key in ("name", "code", "location", "city")).casefold()]
            if warehouse_type:
                rows = [row for row in rows if str(row.get("type", "")).casefold() == warehouse_type]
            if location:
                rows = [row for row in rows if location in " ".join(str(row.get(key, "")) for key in ("location", "city", "state", "country")).casefold()]
            if status:
                rows = [row for row in rows if row["status"] == status]
            rows, pagination = self._sort_and_page(rows, query, allowed_sort={"name", "code", "type", "city", "status", "created_at", "total_products", "total_quantity"})
            return self._envelope(operation, items=rows, pagination=pagination, summary=self._warehouse_summary(tenant))
        if operation == "inventory.warehouses.bulk_delete":
            ids = payload.get("ids")
            if not isinstance(ids, list) or not ids or not all(isinstance(item, str) and item for item in ids):
                raise HTTPException(422, "ids must be a non-empty array of warehouse IDs")
            archived, blocked, missing = [], [], []
            for warehouse_id in dict.fromkeys(ids):
                row = self._warehouses.get((tenant, warehouse_id))
                if row is None or row["_archived"]:
                    missing.append(warehouse_id)
                    continue
                reason = self._warehouse_block_reason(tenant, warehouse_id)
                if reason:
                    blocked.append({"id": warehouse_id, "reason": reason})
                    continue
                before = self._warehouse_public(tenant, row)
                row["_archived"] = True
                row["status"] = "inactive"
                row["is_active"] = False
                self._record_history(tenant, "warehouse", warehouse_id, operation, "archived", before, self._warehouse_public(tenant, row))
                archived.append(warehouse_id)
            return self._envelope(operation, item={"archived_ids": archived, "blocked": blocked, "not_found_ids": missing, "archived_count": len(archived)})
        if operation == "inventory.warehouses.create":
            strict_ui = payload.pop("_strict_ui", False)
            payload = self._normalize_warehouse_payload(payload, strict_ui=strict_ui, creating=True)
            self._validate_warehouse(payload, creating=True)
            self._validate_warehouse_code(tenant, payload.get("code"))
            warehouse_id = str(uuid4())
            row = {**payload, "id": warehouse_id, "tenant_id": tenant, "status": self._status(payload), "_archived": False}
            row["is_active"] = row["status"] == "active"
            row["created_at"] = self._now()
            row["_created_by"] = payload.get("_actor_id")
            self._warehouses[(tenant, warehouse_id)] = row
            self._record_history(tenant, "warehouse", warehouse_id, operation, "created", None, self._warehouse_public(tenant, row))
            return self._envelope(operation, item=self._warehouse_public(tenant, row))

        row = self._get_entity(self._warehouses, tenant, record_id, "Warehouse")
        if operation == "inventory.warehouses.read":
            return self._envelope(operation, item=self._warehouse_public(tenant, row))
        if operation == "inventory.warehouses.stock.read":
            self._require_warehouse(tenant, record_id, require_active=False)
            return self._envelope(operation, items=self._stock_rows(tenant, warehouse_id=record_id))
        if operation == "inventory.warehouses.activity.list":
            self._require_warehouse(tenant, record_id, require_active=False)
            history = self._get_history(tenant, "warehouse", record_id)
            for event in history:
                event["event_type"] = str(event.get("action", "activity")).replace("_", " ").title()
                event["created_at"] = event.get("occurred_at")
                after = event.get("after") or {}
                event["created_by"] = after.get("updatedBy") or after.get("createdBy")
            movements = [line for (t, _), movement in self._movements.items() if t == tenant for line in self._timeline_rows(tenant, movement) if line.get("warehouse_id") == record_id or line.get("source_warehouse_id") == record_id or line.get("destination_warehouse_id") == record_id]
            events = history + movements
            events.sort(key=lambda event: str(event.get("created_at") or ""), reverse=True)
            return self._envelope(operation, items=events)
        if operation == "inventory.warehouses.update":
            if row["_archived"]:
                raise HTTPException(409, "Archived warehouses cannot be updated")
            strict_ui = payload.pop("_strict_ui", False)
            payload = self._normalize_warehouse_payload(payload, strict_ui=strict_ui, creating=False)
            self._validate_warehouse(payload, creating=False)
            if "code" in payload and payload["code"] != row.get("code"):
                raise HTTPException(409, "Warehouse code is read-only after creation")
            before = self._warehouse_public(tenant, row)
            if "status" in payload or "is_active" in payload:
                new_status = self._status(payload, current=row.get("status", "active"))
                if new_status == "inactive":
                    reason = self._warehouse_block_reason(tenant, record_id)
                    if reason:
                        raise HTTPException(409, reason)
            row.update(payload)
            if "status" in payload or "is_active" in payload:
                row["status"] = new_status
                row["is_active"] = row["status"] == "active"
            row["_updated_by"] = payload.get("_actor_id")
            self._record_history(tenant, "warehouse", record_id, operation, "updated", before, self._warehouse_public(tenant, row))
            return self._envelope(operation, item=self._warehouse_public(tenant, row))
        if operation == "inventory.warehouses.status.update":
            before = self._warehouse_public(tenant, row)
            if self._status(payload, current=row["status"]) == "inactive":
                reason = self._warehouse_block_reason(tenant, record_id)
                if reason:
                    raise HTTPException(409, reason)
            row = self._set_status(row, payload, "Warehouse")
            row["_updated_by"] = payload.get("_actor_id")
            self._record_history(tenant, "warehouse", record_id, operation, "status_changed", before, self._warehouse_public(tenant, row))
            return self._envelope(operation, item=self._warehouse_public(tenant, row))
        if operation == "inventory.warehouses.archive":
            if row["_archived"]:
                raise HTTPException(409, "Warehouse is already archived")
            reason = self._warehouse_block_reason(tenant, record_id)
            if reason:
                raise HTTPException(409, reason)
            before = self._warehouse_public(tenant, row)
            row["_archived"] = True
            row["status"] = "inactive"
            row["is_active"] = False
            row["_updated_by"] = payload.get("_actor_id")
            self._record_history(tenant, "warehouse", record_id, operation, "archived", before, self._warehouse_public(tenant, row))
            return self._envelope(operation, item=self._warehouse_public(tenant, row))
        raise HTTPException(404, "Unknown warehouse operation")

    @staticmethod
    def _normalize_warehouse_payload(payload: dict[str, Any], *, strict_ui: bool, creating: bool) -> dict[str, Any]:
        normalized = dict(payload)
        normalized.pop("_strict_ui", None)
        aliases = {"warehouseType": "type", "pinCode": "pin_code", "contactPerson": "contact_person", "contactNumber": "contact_number"}
        for source, target in aliases.items():
            if source in normalized:
                normalized[target] = normalized.pop(source)
        if strict_ui and creating:
            for field in ("name", "code", "address"):
                if not str(normalized.get(field, "")).strip():
                    raise HTTPException(422, f"{field} is required")
        if "status" in normalized:
            normalized["status"] = str(normalized["status"]).lower()
        if "code" in normalized:
            normalized["code"] = str(normalized["code"]).strip().upper()
        return normalized

    def _validate_warehouse_code(self, tenant: str, code: str | None, current_id: str | None = None) -> None:
        if not code:
            return
        if any(t == tenant and warehouse_id != current_id and not row["_archived"] and str(row.get("code", "")).casefold() == code.casefold() for (t, warehouse_id), row in self._warehouses.items()):
            raise HTTPException(409, "Warehouse code already exists in this tenant")

    def _warehouse_block_reason(self, tenant: str, warehouse_id: str | None) -> str | None:
        if warehouse_id is None:
            return None
        has_stock = any(t == tenant and wid == warehouse_id and quantity > 0 for (t, _, wid), quantity in self._balances.items())
        if has_stock:
            return "Warehouse cannot be deactivated or archived while physical stock remains"
        has_open_transfer = any(t == tenant and transfer["status"] in {"draft", "pending", "in_transit", "partially_received"} and warehouse_id in {transfer["source_warehouse_id"], transfer["destination_warehouse_id"]} for (t, _), transfer in self._transfers.items())
        if has_open_transfer:
            return "Warehouse cannot be deactivated or archived while an open transfer exists"
        return None

    def _warehouse_public(self, tenant: str, row: dict[str, Any]) -> dict[str, Any]:
        result = self._public(row)
        warehouse_id = row["id"]
        levels = self._stock_rows(tenant, warehouse_id=warehouse_id)
        positive = {level["product_id"] for level in levels if level["physical_quantity"] > 0}
        result.update({
            "warehouseType": row.get("type"),
            "address": row.get("address"),
            "country": row.get("country"),
            "state": row.get("state"),
            "city": row.get("city"),
            "pinCode": row.get("pin_code"),
            "contactPerson": row.get("contact_person"),
            "contactNumber": row.get("contact_number"),
            "email": row.get("email"),
            "description": row.get("description"),
            "dateCreated": row.get("created_at"),
            "createdBy": row.get("_created_by"),
            "updatedBy": row.get("_updated_by"),
            "total_products": len(positive),
            "total_quantity": sum(level["physical_quantity"] for level in levels),
            "total_stock_items": len(positive),
            "pending_transfers": sum(1 for (t, _), transfer in self._transfers.items() if t == tenant and transfer["status"] in {"draft", "pending", "in_transit", "partially_received"} and warehouse_id in {transfer["source_warehouse_id"], transfer["destination_warehouse_id"]}),
            "status": row.get("status", "active"),
        })
        result.update({"totalProducts": result["total_products"], "totalQuantity": result["total_quantity"], "totalStockItems": result["total_stock_items"], "pendingTransfers": result["pending_transfers"]})
        return result

    def _warehouse_summary(self, tenant: str) -> dict[str, Any]:
        rows = [row for (t, _), row in self._warehouses.items() if t == tenant and not row["_archived"]]
        levels = self._stock_rows(tenant)
        return {
            "total_warehouses": len(rows),
            "active_warehouses": sum(1 for row in rows if row["status"] == "active"),
            "total_stock_items": len({level["product_id"] for level in levels if level["physical_quantity"] > 0}),
            "pending_transfers": sum(1 for (t, _), transfer in self._transfers.items() if t == tenant and transfer["status"] in {"draft", "pending", "in_transit", "partially_received"}),
        }
