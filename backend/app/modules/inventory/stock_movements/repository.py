"""Existing stock movements repository implementation."""
from __future__ import annotations
from typing import Any
from fastapi import HTTPException
import hashlib
import json
from uuid import uuid4


class StockMovementsRepositoryMixin:
    def _movement_summary(self, tenant: str) -> dict[str, Any]:
        rows = [row for (t, _), row in self._movements.items() if t == tenant]
        types = [row["movement_type"] for row in rows if row.get("status") != "cancelled"]
        summary = {
            "total_movements": len(rows),
            "stock_in": sum(1 for value in types if value in {"stock_in", "return", "transfer_in", "transfer_cancel"}),
            "stock_out": sum(1 for value in types if value in {"stock_out", "transfer_out", "project_issue", "sales_dispatch"}),
            "adjustments": sum(1 for value in types if value == "adjustment"),
            "transfers": len({row.get("document_number") or row["id"] for row in rows if row.get("status") != "cancelled" and row["movement_type"] in {"transfer", "transfer_in", "transfer_out", "transfer_cancel"}}),
            "cancelled": sum(1 for row in rows if row.get("status") == "cancelled"),
        }
        summary.update({"totalMovements": summary["total_movements"], "stockIn": summary["stock_in"], "stockOut": summary["stock_out"], "adjustmentsCount": summary["adjustments"], "transfersCount": summary["transfers"]})
        return self._envelope("inventory.stock_movements.summary.read", item=summary)

    def _movements_operation(
        self,
        operation: str,
        tenant: str,
        resource_id: str | None,
        payload: dict[str, Any],
        query: dict[str, str],
    ) -> dict[str, Any]:
        if operation == "inventory.stock_movements.list":
            rows = [self._public(row) for (t, _), row in self._movements.items() if t == tenant]
            timeline_rows = [line for row in rows for line in self._timeline_rows(tenant, row)]
            search = str(query.get("search", "")).strip().casefold()
            source_type = str(query.get("source_type", "")).strip().casefold()
            source_module_filter = str(query.get("source_module", query.get("related_module", ""))).strip().casefold()
            source_record_filter = str(query.get("source_record_id", "")).strip()
            if source_record_filter:
                rows = [row for row in rows if str(row.get("source_record_id", "")) == source_record_filter]
            movement_type = str(query.get("movement_type", "")).strip().casefold().replace("-", "_")
            direction = str(query.get("direction", "")).strip().casefold()
            warehouse_filter = str(query.get("warehouse_id", "")).strip()
            document_number = str(query.get("document_number", "")).strip().casefold()
            remark = str(query.get("remark", "")).strip().casefold()
            movement_id_filter = str(query.get("movement_id", "")).strip().casefold()
            part_number = str(query.get("part_number", "")).strip().casefold()
            from_date = self._parse_query_date(query.get("from_date"), "from_date")
            to_date = self._parse_query_date(query.get("to_date"), "to_date")
            filtered = []
            for row in timeline_rows:
                searchable = " ".join(str(row.get(key, "") or "") for key in ("movement_id", "product_name", "product_sku", "part_number", "source_type", "document_number", "remark", "movement_type")).casefold()
                if search and search not in searchable:
                    continue
                if source_type and str(row.get("source_type", "")).casefold() != source_type:
                    continue
                if source_module_filter and str(row.get("source_module", "")).casefold() != source_module_filter:
                    continue
                if movement_type and row["movement_type"] != movement_type:
                    normalized_event = movement_type.replace(" ", "_")
                    if normalized_event not in {str(row.get("event_type", "")).casefold().replace(" ", "_"), row["movement_type"]}:
                        continue
                if direction and row.get("direction") != direction:
                    continue
                if warehouse_filter and warehouse_filter not in {row.get("warehouse_id"), row.get("source_warehouse_id"), row.get("destination_warehouse_id")}:
                    continue
                if movement_id_filter and movement_id_filter not in row["movement_id"].casefold():
                    continue
                if part_number and part_number not in str(row.get("part_number", "")).casefold():
                    continue
                if document_number and document_number not in str(row.get("document_number", "")).casefold():
                    continue
                if remark and remark not in str(row.get("remark", "")).casefold():
                    continue
                created = self._parse_query_date(row["created_at"], "created_at")
                if from_date and created < from_date:
                    continue
                if to_date and created > to_date:
                    continue
                filtered.append(row)
            filtered, pagination = self._sort_and_page(
                filtered,
                query,
                allowed_sort={"created_at", "movement_id", "product_name", "product_sku", "part_number", "quantity", "source_type", "document_number", "remark", "movement_type", "direction", "warehouse_name", "previous_stock", "updated_stock"},
                default_order="desc",
            )
            visible_ids = {row["movement_id"] for row in filtered}
            visible_movements = [row for row in rows if row["id"] in visible_ids]
            return self._envelope(
                operation,
                items=visible_movements,
                timeline_items=filtered,
                pagination=pagination,
            )
        if operation == "inventory.stock_movements.read":
            return self._envelope(operation, item=self._get_entity(self._movements, tenant, resource_id, "Stock movement"))
        if operation == "inventory.stock_movements.history.list":
            self._get_entity(self._movements, tenant, resource_id, "Stock movement")
            return self._envelope(operation, items=self._get_history(tenant, "stock_movement", resource_id))
        if operation == "inventory.stock_movements.cancel":
            return self._cancel_movement(tenant, resource_id)
        if operation in {
            "inventory.stock_movements.create",
            "inventory.stock_movements.stock_in.create",
            "inventory.stock_movements.stock_out.create",
            "inventory.stock_movements.transfer.create",
            "inventory.stock_movements.adjustment.create",
            "inventory.stock_movements.returns.create",
        }:
            movement_type = self._movement_type(operation, payload)
            idem_key = payload.get("idempotency_key")
            fingerprint = hashlib.sha256(
                json.dumps(
                    {"operation": operation, "payload": payload},
                    sort_keys=True,
                    separators=(",", ":"),
                    default=str,
                ).encode("utf-8")
            ).hexdigest()
            if idem_key:
                prior = self._idempotency.get((tenant, str(idem_key)))
                if prior:
                    prior_id, prior_fingerprint = prior
                    if fingerprint != prior_fingerprint:
                        raise HTTPException(409, "idempotency_key was already used for a different request")
                    return self._envelope(operation, item=self._public(self._movements[(tenant, prior_id)]), replayed=True)
            lines, deltas = self._prepare_movement(tenant, movement_type, payload)
            ledger_entries = self._movement_ledger_entries(tenant, movement_type, lines)
            self._apply_deltas(tenant, deltas)
            movement_id = str(uuid4())
            now = self._now()
            source_module = payload.get("source_module")
            source_type = payload.get("source_type")
            if source_type is None and source_module:
                source_type = {"purchase": "purchase", "sales": "invoice", "projects": "project"}.get(
                    str(source_module).casefold(), str(source_module)
                )
            movement = {
                "id": movement_id,
                "tenant_id": tenant,
                "movement_type": movement_type,
                "items": lines,
                "source_module": source_module,
                "source_record_id": payload.get("source_record_id"),
                "source_type": self._movement_text(source_type, "source_type"),
                "document_number": self._movement_text(payload.get("document_number") or payload.get("source_record_id"), "document_number"),
                "remark": self._movement_text(payload.get("remark"), "remark"),
                "idempotency_key": str(idem_key) if idem_key else None,
                "status": "posted",
                "created_at": now,
                "created_by": payload.get("_actor_id"),
                "ledger_entries": ledger_entries,
                "cancelled_at": None,
            }
            self._movements[(tenant, movement_id)] = movement
            if idem_key:
                self._idempotency[(tenant, str(idem_key))] = (movement_id, fingerprint)
            self._record_history(tenant, "stock_movement", movement_id, operation, "created", None, self._public(movement))
            return self._envelope(operation, item=self._public(movement))
        raise HTTPException(404, "Unknown stock-movement operation")

    @staticmethod
    def _movement_event_label(movement: dict[str, Any]) -> str:
        kind = movement.get("movement_type")
        module = str(movement.get("source_module", "")).casefold()
        if kind == "stock_out":
            return "Sales Dispatch" if module == "sales" else "Project Issue" if module == "projects" else "Stock Dispatched"
        return {
            "stock_in": "Goods Received" if module == "purchase" else "Stock In",
            "stock_reserved": "Stock Reserved",
            "stock_released": "Stock Released",
            "return": "Customer Return",
            "adjustment": "Stock Adjustment",
            "transfer": "Warehouse Transfer",
            "transfer_out": "Warehouse Transfer Out",
            "transfer_in": "Warehouse Transfer In",
            "transfer_cancel": "Transfer Cancellation",
        }.get(kind, str(kind or "Movement").replace("_", " ").title())

    @staticmethod
    def _movement_text(value: Any, field: str) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str) or not value.strip():
            raise HTTPException(422, f"{field} must be a non-empty string")
        return value.strip()
