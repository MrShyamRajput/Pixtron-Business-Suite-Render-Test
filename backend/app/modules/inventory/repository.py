"""Ephemeral Inventory domain adapter for local API and workflow tests."""

from __future__ import annotations

from .models import ProductRecord

import asyncio
import copy
import hashlib
import json
import re
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any
from uuid import NAMESPACE_URL, uuid4, uuid5

from fastapi import HTTPException

from .contracts import SettingsActor


from .products.repository import ProductsRepositoryMixin
from .warehouses.repository import WarehousesRepositoryMixin
from .stock_levels.repository import StockLevelsRepositoryMixin
from .stock_movements.repository import StockMovementsRepositoryMixin
from .transfers.repository import TransfersRepositoryMixin
from .reservations.repository import ReservationsRepositoryMixin
from .stock_adjustments.repository import StockAdjustmentsRepositoryMixin
from .summary.repository import SummaryRepositoryMixin

class InMemoryInventoryBackend(ProductsRepositoryMixin, WarehousesRepositoryMixin, StockLevelsRepositoryMixin, StockMovementsRepositoryMixin, TransfersRepositoryMixin, ReservationsRepositoryMixin, StockAdjustmentsRepositoryMixin, SummaryRepositoryMixin):
    """Tenant-scoped product, warehouse, movement, and stock ledger for dev tests.

    State disappears when the process exits. This adapter is not a PostgreSQL
    implementation and is not safe for production or cross-process use.
    """

    def __init__(self) -> None:
        self._products: dict[tuple[str, str], ProductRecord] = {}
        self._warehouses: dict[tuple[str, str], dict[str, Any]] = {}
        self._movements: dict[tuple[str, str], dict[str, Any]] = {}
        self._transfers: dict[tuple[str, str], dict[str, Any]] = {}
        self._reservations: dict[tuple[str, str], dict[str, Any]] = {}
        self._relations: dict[tuple[str, str], list[dict[str, Any]]] = {}
        self._balances: dict[tuple[str, str, str], Decimal] = {}
        self._reserved: dict[tuple[str, str, str], Decimal] = {}
        self._minimums: dict[tuple[str, str, str], Decimal] = {}
        self._balance_updated_at: dict[tuple[str, str, str], str] = {}
        self._level_ids: dict[tuple[str, str, str], str] = {}
        self._level_keys: dict[tuple[str, str], tuple[str, str, str]] = {}
        self._history: dict[tuple[str, str, str], list[dict[str, Any]]] = {}
        self._idempotency: dict[tuple[str, str], tuple[str, str]] = {}
        self._workflow_idempotency: dict[tuple[str, str], tuple[str, str, str, str]] = {}
        self._lock = asyncio.Lock()

    async def set_reserved_stock(
        self, *, tenant_id: str, product_id: str, warehouse_id: str, quantity: Any
    ) -> None:
        """Host integration hook for Sales reservations; not an HTTP route."""
        reserved = self._decimal(quantity, "reserved_stock", minimum=Decimal("0"))
        async with self._lock:
            self._require_product(tenant_id, product_id)
            self._require_warehouse(tenant_id, warehouse_id)
            key = (tenant_id, product_id, warehouse_id)
            on_hand = self._balances.get(key, Decimal("0"))
            if reserved > on_hand:
                raise HTTPException(409, "Reserved stock cannot exceed on-hand stock")
            self._reserved[key] = reserved
            self._balance_updated_at[key] = self._now()

    async def execute(
        self,
        operation: str,
        *,
        actor: SettingsActor,
        tenant_id: str,
        resource_id: str | None = None,
        payload: dict[str, Any] | None = None,
        query: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        payload = dict(payload or {})
        query = dict(query or {})
        for alias, canonical in (("q", "search"), ("sortBy", "sort_by"), ("sortDirection", "sort_order"), ("pageSize", "page_size")):
            if alias in query and canonical not in query:
                query[canonical] = query[alias]
        if actor is not None:
            payload.setdefault("_actor_id", actor.subject_id)
        async with self._lock:
            if operation == "inventory.summary.read":
                return self._summary_operation(tenant_id)
            if operation == "inventory.stock_levels.summary.read":
                return self._stock_levels_summary(tenant_id, query)
            if operation == "inventory.stock_movements.summary.read":
                return self._movement_summary(tenant_id)
            if operation.startswith("inventory.hardware_products.") or operation.startswith("inventory.software_products."):
                _, family, action, *tail = operation.split(".")
                if action in {"related_records", "stock"}:
                    return self._product_related_operation(
                        tenant_id,
                        resource_id,
                        payload,
                        "hardware" if family == "hardware_products" else "software",
                        action,
                        tail[0] if tail else "list",
                    )
                if action == "minimum_stock" and family == "hardware_products":
                    return self._hardware_minimum_stock(tenant_id, resource_id, payload)
                payload["product_family"] = "hardware" if family == "hardware_products" else "software"
                query = {**query, "product_family": payload["product_family"]}
                operation = f"inventory.products.{action}"
            if operation.startswith("inventory.ui_warehouses."):
                action = operation.split(".")[-1]
                payload["_strict_ui"] = True
                operation = f"inventory.warehouses.{action}"
            if operation.startswith("inventory.products."):
                return self._products_operation(operation, tenant_id, resource_id, payload, query)
            if operation.startswith("inventory.transfers."):
                return self._transfers_operation(operation, tenant_id, resource_id, payload, query)
            if operation.startswith("inventory.reservations."):
                return self._reservations_operation(operation, tenant_id, resource_id, payload, query)
            if operation == "inventory.stock_adjustments.create":
                return self._stock_adjustment(tenant_id, payload)
            if operation.startswith("inventory.warehouses."):
                return self._warehouses_operation(operation, tenant_id, resource_id, payload, query)
            if operation.startswith("inventory.stock_levels."):
                return self._stock_levels_operation(operation, tenant_id, resource_id, payload, query)
            if operation.startswith("inventory.stock_movements."):
                return self._movements_operation(operation, tenant_id, resource_id, payload, query)
            raise HTTPException(404, "Unknown Inventory operation")







    def _product_block_reason(self, tenant: str, product_id: str | None) -> str | None:
        if product_id is None:
            return None
        has_stock = any(t == tenant and pid == product_id and quantity > 0 for (t, pid, _), quantity in self._balances.items())
        if has_stock:
            return "Product cannot be archived while physical stock remains"
        has_reservation = any(t == tenant and pid == product_id and quantity > 0 for (t, pid, _), quantity in self._reserved.items())
        if has_reservation:
            return "Product cannot be archived while stock is reserved"
        has_transfer = any(t == tenant and transfer["status"] in {"draft", "pending", "in_transit", "partially_received"} and any(line["product_id"] == product_id for line in transfer["items"]) for (t, _), transfer in self._transfers.items())
        if has_transfer:
            return "Product cannot be archived while an open transfer exists"
        return None







    def _product_related_operation(
        self, tenant: str, product_id: str | None, payload: dict[str, Any], family: str, action: str, verb: str
    ) -> dict[str, Any]:
        product = self._get_entity(self._products, tenant, product_id, "Product")
        if product.get("_archived"):
            raise HTTPException(404, "Product not found")
        if product.get("product_family", "hardware") != family:
            raise HTTPException(404, "Product not found in this catalog")
        if family == "hardware" and action == "stock":
            return self._envelope("inventory.hardware_products.stock.read", items=self._stock_rows(tenant, product_id=product_id))
        if verb == "list":
            if family == "hardware":
                allowed = {"purchase": "purchase", "sales": "sales", "projects": "projects", "inventory": "inventory"}
                requested = str(payload.get("module", "")).casefold()
                modules = [allowed[requested]] if requested in allowed else list(allowed.values())
                records = [item for module in modules for item in self._related_records_for_product(tenant, product_id, module)]
            else:
                records = self._relations_for_product(tenant, product_id, None)
            return self._envelope(f"inventory.{family}_products.related_records.list", items=records)
        if family == "software" and verb == "create":
            module = str(payload.get("module", "")).casefold()
            record_id = self._movement_text(payload.get("record_id"), "record_id")
            if module not in {"sales", "projects"} or not record_id:
                raise HTTPException(422, "module must be sales or projects and record_id is required")
            key = (tenant, product_id)
            license_count = payload.get("license_count", payload.get("licenseCount"))
            if license_count is not None:
                license_count = int(self._decimal(license_count, "licenseCount", minimum=Decimal("0")))
            record = {"module": module, "record_id": record_id, "record_type": payload.get("record_type"), "label": payload.get("label"), "license_count": license_count, "status": payload.get("status"), "linked_at": self._now(), "linked_by": payload.get("_actor_id")}
            relations = self._relations.setdefault(key, [])
            if any(x["module"] == module and x["record_id"] == record_id for x in relations):
                raise HTTPException(409, "Related record is already linked")
            relations.append(record)
            self._record_history(tenant, "product", product_id, "inventory.software_products.related_records.create", "related_record_linked", None, record)
            return self._envelope("inventory.software_products.related_records.create", item=record)
        raise HTTPException(404, "Unknown product related-record operation")

    def _hardware_minimum_stock(self, tenant: str, product_id: str | None, payload: dict[str, Any]) -> dict[str, Any]:
        product = self._require_product(tenant, product_id, require_active=False)
        if product.get("product_family", "hardware") != "hardware":
            raise HTTPException(404, "Hardware product not found")
        raw = payload.get("minimum_stock", payload.get("minimumStock"))
        if raw is None:
            raise HTTPException(422, "minimumStock is required")
        minimum = self._decimal(raw, "minimumStock", minimum=Decimal("0"))
        before = self._product_public(product)
        product["minimum_stock"] = float(minimum)
        for key in [key for key in self._minimums if key[0] == tenant and key[1] == product_id]:
            self._minimums.pop(key, None)
        now = self._now()
        for key in self._balances:
            if key[0] == tenant and key[1] == product_id:
                self._balance_updated_at[key] = now
        self._record_history(tenant, "product", product_id, "inventory.hardware_products.minimum_stock.update", "minimum_stock_updated", before, self._product_public(product))
        return self._envelope("inventory.hardware_products.minimum_stock.update", item=self._product_public(product))

    def _related_records_for_product(self, tenant: str, product_id: str, module: str) -> list[dict[str, Any]]:
        result = []
        for (t, _), movement in self._movements.items():
            if t != tenant or str(movement.get("source_module", "")).casefold() != module:
                continue
            for line in movement.get("items", []):
                if line.get("product_id") == product_id:
                    result.append({"module": module, "record_id": movement.get("source_record_id"), "document_number": movement.get("document_number"), "movement_id": movement["id"], "movement_type": movement["movement_type"], "quantity": line.get("quantity", line.get("quantity_delta")), "created_at": movement["created_at"]})
        return result

    def _relations_for_product(self, tenant: str, product_id: str, module: str | None) -> list[dict[str, Any]]:
        relations = copy.deepcopy(self._relations.get((tenant, product_id), []))
        result = [row for row in relations if module is None or row.get("module") == module]
        for row in result:
            row["licenseCount"] = row.get("license_count")
            row["recordId"] = row.get("record_id")
        return result





    def _workflow_replay(self, tenant: str, operation: str, payload: dict[str, Any]) -> dict[str, Any] | None:
        key = payload.get("idempotency_key")
        if not key:
            return None
        fingerprint = hashlib.sha256(json.dumps({k: v for k, v in payload.items() if k not in {"_actor_id", "idempotency_key"}}, sort_keys=True, separators=(",", ":"), default=str).encode("utf-8")).hexdigest()
        prior = self._workflow_idempotency.get((tenant, str(key)))
        if prior is None:
            return None
        previous_operation, previous_fingerprint, entity_type, entity_id = prior
        if previous_operation != operation or previous_fingerprint != fingerprint:
            raise HTTPException(409, "idempotency_key was already used for a different request")
        table = {"transfer": self._transfers, "reservation": self._reservations, "movement": self._movements}[entity_type]
        row = self._get_entity(table, tenant, entity_id, entity_type.title())
        public = self._transfer_public(row) if entity_type == "transfer" else self._public(row)
        return self._envelope(operation, item=public, replayed=True)

    def _remember_workflow(self, tenant: str, operation: str, payload: dict[str, Any], entity_type: str, entity_id: str) -> None:
        key = payload.get("idempotency_key")
        if not key:
            return
        fingerprint = hashlib.sha256(json.dumps({k: v for k, v in payload.items() if k not in {"_actor_id", "idempotency_key"}}, sort_keys=True, separators=(",", ":"), default=str).encode("utf-8")).hexdigest()
        self._workflow_idempotency[(tenant, str(key))] = (operation, fingerprint, entity_type, entity_id)

    def _append_ui_movement(self, tenant: str, transfer: dict[str, Any], kind: str, entries: list[dict[str, Any]], remark: str) -> None:
        if not entries:
            return
        now = self._now(); movement_id = str(uuid4())
        movement = {"id": movement_id, "tenant_id": tenant, "movement_type": kind, "items": [{"product_id": entry["product_id"], "quantity": abs(entry["signed_quantity"]), "warehouse_id": entry.get("warehouse_id"), "source_warehouse_id": entry.get("source_warehouse_id"), "destination_warehouse_id": entry.get("destination_warehouse_id")} for entry in entries], "source_module": "inventory", "source_record_id": transfer["id"], "source_type": "transfer", "document_number": transfer["transfer_number"], "remark": remark, "status": "posted", "created_at": now, "created_by": transfer.get("created_by"), "ledger_entries": copy.deepcopy(entries), "cancelled_at": None}
        self._movements[(tenant, movement_id)] = movement
        self._record_history(tenant, "stock_movement", movement_id, "inventory.transfers.workflow", kind, None, self._public(movement))

    def _append_reservation_movement(self, tenant: str, reservation: dict[str, Any], kind: str, quantity: float, physical: float, reserved_before: float, reserved_after: float) -> None:
        now = self._now(); movement_id = str(uuid4())
        entry = {"product_id": reservation["product_id"], "warehouse_id": reservation["warehouse_id"], "signed_quantity": -quantity if kind == "stock_reserved" else quantity, "previous_stock": physical, "updated_stock": physical, "reserved_previous": reserved_before, "reserved_updated": reserved_after}
        movement = {"id": movement_id, "tenant_id": tenant, "movement_type": kind, "items": [{"product_id": reservation["product_id"], "warehouse_id": reservation["warehouse_id"], "quantity": quantity}], "source_module": reservation.get("related_module") or "inventory", "source_record_id": reservation.get("reference_id") or reservation["id"], "source_type": "reservation", "document_number": reservation.get("reference_id"), "remark": "Stock reserved" if kind == "stock_reserved" else "Stock reservation released", "status": "posted", "created_at": now, "created_by": reservation.get("created_by"), "ledger_entries": [entry], "cancelled_at": None}
        self._movements[(tenant, movement_id)] = movement
        self._record_history(tenant, "stock_movement", movement_id, "inventory.reservations.workflow", kind, None, self._public(movement))

    def _movement_ledger_entries(self, tenant: str, movement_type: str, lines: list[dict[str, Any]]) -> list[dict[str, Any]]:
        entries = []
        for line in lines:
            product_id = line["product_id"]
            if movement_type == "transfer":
                pairs = [(line["source_warehouse_id"], -Decimal(str(line["quantity"]))), (line["destination_warehouse_id"], Decimal(str(line["quantity"]))) ]
            else:
                quantity = Decimal(str(line.get("quantity_delta", line.get("quantity", 0))))
                if movement_type in {"stock_out"}:
                    quantity = -quantity
                pairs = [(line["warehouse_id"], quantity)]
            for warehouse_id, signed in pairs:
                key = (tenant, product_id, warehouse_id); before = self._balances.get(key, Decimal("0"))
                entries.append({"product_id": product_id, "warehouse_id": warehouse_id, "source_warehouse_id": line.get("source_warehouse_id"), "destination_warehouse_id": line.get("destination_warehouse_id"), "signed_quantity": float(signed), "previous_stock": float(before), "updated_stock": float(before + signed)})
        return entries

    def _prepare_movement(
        self, tenant: str, movement_type: str, payload: dict[str, Any]
    ) -> tuple[list[dict[str, Any]], dict[tuple[str, str], Decimal]]:
        raw_lines = payload.get("items")
        if raw_lines is None:
            raw_lines = [payload]
        if not isinstance(raw_lines, list) or not raw_lines:
            raise HTTPException(422, "items must be a non-empty array")
        common = {key: value for key, value in payload.items() if key != "items"}
        prepared: list[dict[str, Any]] = []
        deltas: dict[tuple[str, str], Decimal] = {}
        for raw in raw_lines:
            if not isinstance(raw, dict):
                raise HTTPException(422, "Each movement item must be an object")
            line = {**common, **raw}
            product_id = str(line.get("product_id", "")).strip()
            product = self._require_product(tenant, product_id)
            if product.get("product_family", "hardware") != "hardware" or product.get("item_type") == "service":
                raise HTTPException(422, "Stock movements require a physical hardware product")
            normalized: dict[str, Any] = {"product_id": product_id}
            if movement_type == "adjustment":
                delta = self._decimal(line.get("quantity_delta"), "quantity_delta", allow_negative=True)
                if delta == 0:
                    raise HTTPException(422, "quantity_delta must not be zero")
                warehouse_id = str(line.get("warehouse_id", "")).strip()
                self._require_warehouse(tenant, warehouse_id)
                self._add_delta(deltas, product_id, warehouse_id, delta)
                normalized.update(warehouse_id=warehouse_id, quantity_delta=float(delta))
            elif movement_type == "transfer":
                quantity = self._decimal(line.get("quantity"), "quantity", minimum=Decimal("0.00000001"))
                source_id = str(line.get("source_warehouse_id", line.get("from_warehouse_id", ""))).strip()
                destination_id = str(line.get("destination_warehouse_id", line.get("to_warehouse_id", ""))).strip()
                self._require_warehouse(tenant, source_id)
                self._require_warehouse(tenant, destination_id)
                if source_id == destination_id:
                    raise HTTPException(422, "Transfer source and destination warehouses must differ")
                self._add_delta(deltas, product_id, source_id, -quantity)
                self._add_delta(deltas, product_id, destination_id, quantity)
                normalized.update(source_warehouse_id=source_id, destination_warehouse_id=destination_id, quantity=float(quantity))
            else:
                quantity = self._decimal(line.get("quantity"), "quantity", minimum=Decimal("0.00000001"))
                warehouse_id = str(line.get("warehouse_id", "")).strip()
                self._require_warehouse(tenant, warehouse_id)
                delta = -quantity if movement_type == "stock_out" else quantity
                self._add_delta(deltas, product_id, warehouse_id, delta)
                normalized.update(warehouse_id=warehouse_id, quantity=float(quantity))
            prepared.append(normalized)

        for (product_id, warehouse_id), delta in deltas.items():
            current = self._balances.get((tenant, product_id, warehouse_id), Decimal("0"))
            next_balance = current + delta
            if next_balance < 0:
                raise HTTPException(409, "Movement would make on-hand stock negative")
            if next_balance < self._reserved.get((tenant, product_id, warehouse_id), Decimal("0")):
                raise HTTPException(409, "Movement would consume stock reserved by Sales")
        return prepared, deltas

    def _cancel_movement(self, tenant: str, movement_id: str | None) -> dict[str, Any]:
        movement = self._get_entity(self._movements, tenant, movement_id, "Stock movement")
        if movement["status"] != "posted":
            raise HTTPException(409, "Only posted stock movements can be cancelled")
        reverse = self._reverse_deltas(movement)
        for (product_id, warehouse_id), delta in reverse.items():
            balance = self._balances.get((tenant, product_id, warehouse_id), Decimal("0"))
            if balance + delta < 0:
                raise HTTPException(409, "Movement cannot be cancelled because subsequent stock use would make stock negative")
            if balance + delta < self._reserved.get((tenant, product_id, warehouse_id), Decimal("0")):
                raise HTTPException(409, "Movement cannot be cancelled because stock is currently reserved")
        before = self._public(movement)
        self._apply_deltas(tenant, reverse)
        movement["status"] = "cancelled"
        movement["cancelled_at"] = self._now()
        self._record_history(tenant, "stock_movement", movement["id"], "inventory.stock_movements.cancel", "cancelled", before, self._public(movement))
        return self._envelope("inventory.stock_movements.cancel", item=self._public(movement))

    def _reverse_deltas(self, movement: dict[str, Any]) -> dict[tuple[str, str], Decimal]:
        result: dict[tuple[str, str], Decimal] = {}
        kind = movement["movement_type"]
        for line in movement["items"]:
            product_id = line["product_id"]
            if kind == "adjustment":
                self._add_delta(result, product_id, line["warehouse_id"], -Decimal(str(line["quantity_delta"])))
            elif kind == "transfer":
                quantity = Decimal(str(line["quantity"]))
                self._add_delta(result, product_id, line["source_warehouse_id"], quantity)
                self._add_delta(result, product_id, line["destination_warehouse_id"], -quantity)
            else:
                quantity = Decimal(str(line["quantity"]))
                inverse = -quantity if kind in {"stock_in", "return"} else quantity
                self._add_delta(result, product_id, line["warehouse_id"], inverse)
        return result




    def _timeline_rows(self, tenant: str, movement: dict[str, Any]) -> list[dict[str, Any]]:
        rows = []
        ledger = movement.get("ledger_entries") or []
        for line in movement.get("items", []):
            product = self._products.get((tenant, line["product_id"]), {})
            quantity = line.get("quantity", line.get("quantity_delta", 0))
            entries = [entry for entry in ledger if entry.get("product_id") == line["product_id"]]
            if not entries:
                entries = [None]
            for entry in entries:
                entry = entry or {}
                warehouse_id = entry.get("warehouse_id") or line.get("warehouse_id")
                warehouse = self._warehouses.get((tenant, warehouse_id), {}) if warehouse_id else {}
                signed = entry.get("signed_quantity", quantity)
                rows.append({
                    "movement_id": movement["id"], "product_id": line["product_id"],
                    "product_name": product.get("name", product.get("sku")), "product_sku": product.get("sku"),
                    "part_number": product.get("part_number"), "warehouse_id": warehouse_id,
                    "warehouse_name": warehouse.get("name"), "source_warehouse_id": entry.get("source_warehouse_id"),
                    "destination_warehouse_id": entry.get("destination_warehouse_id"), "quantity": abs(signed),
                    "signed_quantity": signed, "direction": "in" if Decimal(str(signed)) >= 0 else "out",
                    "previous_stock": entry.get("previous_stock"), "updated_stock": entry.get("updated_stock"),
                    "reserved_previous": entry.get("reserved_previous"), "reserved_updated": entry.get("reserved_updated"),
                    "created_by": movement.get("created_by"), "reference_number": movement.get("document_number"),
                    "source_module": movement.get("source_module"), "source_record_id": movement.get("source_record_id"),
                    "source_type": movement.get("source_type"), "document_number": movement.get("document_number"),
                    "remark": movement.get("remark"), "movement_type": movement["movement_type"],
                    "event_type": self._movement_event_label(movement),
                    "created_at": movement["created_at"],
                    "movementId": movement["id"], "productId": line["product_id"],
                    "productName": product.get("name", product.get("sku")), "productSku": product.get("sku"),
                    "warehouseId": warehouse_id, "warehouseName": warehouse.get("name"),
                    "signedQuantity": signed, "previousStock": entry.get("previous_stock"),
                    "updatedStock": entry.get("updated_stock"), "referenceNumber": movement.get("document_number"),
                    "createdBy": movement.get("created_by"), "eventType": self._movement_event_label(movement),
                    "createdAt": movement["created_at"],
                })
        return rows



    @staticmethod
    def _parse_query_date(value: str | None, field: str) -> datetime | None:
        if not value:
            return None
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            raise HTTPException(422, f"{field} must be an ISO 8601 date or datetime") from None
        if len(value) == 10 and field == "to_date":
            parsed = parsed.replace(hour=23, minute=59, second=59, microsecond=999999)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed

    @classmethod
    def _sort_and_page(
        cls,
        rows: list[dict[str, Any]],
        query: dict[str, str],
        *,
        allowed_sort: set[str],
        default_order: str = "asc",
    ) -> tuple[list[dict[str, Any]], dict[str, int | str]]:
        sort_by = str(query.get("sort_by", query.get("sortBy", ""))).strip()
        sort_by = {"price": "selling_price", "cost": "purchase_price", "dateCreated": "created_at", "lastUpdated": "last_updated", "availableStock": "available_quantity", "partNumber": "part_number", "movementId": "movement_id", "productName": "product_name"}.get(sort_by, sort_by)
        sort_order = str(query.get("sort_order", default_order)).strip().lower()
        if sort_order not in {"asc", "desc"}:
            raise HTTPException(422, "sort_order must be asc or desc")
        if sort_by:
            if sort_by not in allowed_sort:
                raise HTTPException(422, f"sort_by must be one of: {', '.join(sorted(allowed_sort))}")
            rows = sorted(rows, key=lambda row: (row.get(sort_by) is None, row.get(sort_by, "")), reverse=sort_order == "desc")
        try:
            page = int(query.get("page", "1"))
            if "page_size" in query:
                page_size = int(query["page_size"])
            elif "page" in query:
                page_size = 100
            else:
                page_size = max(len(rows), 1)
        except (TypeError, ValueError):
            raise HTTPException(422, "page and page_size must be integers") from None
        if page < 1 or page_size < 1 or ("page_size" in query and page_size > 1000):
            raise HTTPException(422, "page must be positive and page_size must be between 1 and 1000")
        total = len(rows)
        start = (page - 1) * page_size
        page_rows = rows[start : start + page_size]
        return page_rows, {
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": (total + page_size - 1) // page_size,
            "sort_by": sort_by,
            "sort_order": sort_order,
        }

    def _movement_type(self, operation: str, payload: dict[str, Any]) -> str:
        if operation.endswith("stock_in.create"):
            return "stock_in"
        if operation.endswith("stock_out.create"):
            return "stock_out"
        if operation.endswith("transfer.create"):
            return "transfer"
        if operation.endswith("adjustment.create"):
            return "adjustment"
        if operation.endswith("returns.create"):
            return "return"
        kind = str(payload.get("movement_type", "")).strip().lower()
        aliases = {
            "stock-in": "stock_in", "stock-out": "stock_out", "returns": "return",
            "goods_received": "stock_in", "stock_received": "stock_in",
            "stock_dispatched": "stock_out", "sales_dispatch": "stock_out", "project_issue": "stock_out",
            "stock_returned": "return", "customer_return": "return",
            "warehouse_transfer": "transfer", "stock_adjustment": "adjustment",
        }
        kind = kind.replace(" ", "_")
        kind = aliases.get(kind, kind)
        if kind not in {"stock_in", "stock_out", "transfer", "adjustment", "return"}:
            raise HTTPException(422, "movement_type must identify stock-in, stock-out, transfer, adjustment, or return")
        return kind



    @staticmethod
    def _validate_warehouse(payload: dict[str, Any], *, creating: bool) -> None:
        if "name" in payload and not isinstance(payload["name"], str):
            raise HTTPException(422, "name must be a string")
        if creating and not str(payload.get("name", "")).strip():
            raise HTTPException(422, "name is required")
        if "name" in payload and (not isinstance(payload["name"], str) or not payload["name"].strip()):
            raise HTTPException(422, "name must be a non-empty string")
        if "location" in payload and not isinstance(payload["location"], str):
            raise HTTPException(422, "location must be a string")
        for field in ("code", "type", "address", "country", "state", "city", "pin_code", "contact_person", "contact_number", "email", "description"):
            if field in payload and payload[field] is not None and not isinstance(payload[field], str):
                raise HTTPException(422, f"{field} must be a string")
        for field in ("address", "country", "state", "city", "contact_person", "contact_number", "email"):
            if field in payload and payload[field] is not None and not payload[field].strip():
                raise HTTPException(422, f"{field} must not be blank")
        if "email" in payload and payload["email"] is not None and ("@" not in payload["email"] or payload["email"].startswith("@") or payload["email"].endswith("@")):
            raise HTTPException(422, "email must be a valid email address")
        if "email" in payload and payload["email"] is not None and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", payload["email"]):
            raise HTTPException(422, "email must be a valid email address")
        if "contact_number" in payload and payload["contact_number"] is not None and not re.fullmatch(r"\d{10}", payload["contact_number"]):
            raise HTTPException(422, "contact_number must contain exactly 10 digits")
        if "pin_code" in payload and payload["pin_code"] is not None and payload["pin_code"] and not re.fullmatch(r"\d{1,10}", payload["pin_code"]):
            raise HTTPException(422, "pin_code must contain digits only (up to 10 digits)")
        if "contact_person" in payload and payload["contact_person"] and not re.fullmatch(r"[A-Za-z][A-Za-z .'-]*", payload["contact_person"]):
            raise HTTPException(422, "contact_person must contain a valid name")
        if "responsible_employee_id" in payload and not isinstance(payload["responsible_employee_id"], str):
            raise HTTPException(422, "responsible_employee_id must be a string")
        if "status" in payload:
            InMemoryInventoryBackend._status(payload)

    @staticmethod
    def _status(payload: dict[str, Any], current: str = "active") -> str:
        if "status" in payload:
            if not isinstance(payload["status"], str):
                raise HTTPException(422, "status must be active or inactive")
            value = str(payload["status"]).lower()
        elif "is_active" in payload:
            if not isinstance(payload["is_active"], bool):
                raise HTTPException(422, "is_active must be a boolean")
            value = "active" if payload["is_active"] else "inactive"
        else:
            value = current
        if value not in {"active", "inactive"}:
            raise HTTPException(422, "status must be active or inactive")
        return value

    def _set_status(self, row: dict[str, Any], payload: dict[str, Any], entity: str) -> dict[str, Any]:
        if row.get("_archived"):
            raise HTTPException(409, f"Archived {entity.lower()} cannot change status")
        if not payload or not ({"status", "is_active"} & payload.keys()):
            raise HTTPException(422, f"status or is_active is required to change {entity.lower()} status")
        status = self._status(payload, current=row["status"])
        row["status"] = status
        row["is_active"] = status == "active"
        return row

    def _require_product(
        self, tenant: str, product_id: str | None, *, require_active: bool = True
    ) -> dict[str, Any]:
        product = self._products.get((tenant, str(product_id or "")))
        if product is None or product["_archived"]:
            raise HTTPException(404, "Product not found")
        if product.get("item_type", "product") != "product":
            raise HTTPException(409, "Service items do not have inventory stock")
        if require_active and product["status"] != "active":
            raise HTTPException(409, "Product is inactive")
        return product

    def _require_warehouse(
        self, tenant: str, warehouse_id: str | None, *, require_active: bool = True
    ) -> dict[str, Any]:
        warehouse = self._warehouses.get((tenant, str(warehouse_id or "")))
        if warehouse is None or warehouse["_archived"]:
            raise HTTPException(404, "Warehouse not found")
        if require_active and warehouse["status"] != "active":
            raise HTTPException(409, "Warehouse is inactive")
        return warehouse

    @staticmethod
    def _get_entity(table: dict[tuple[str, str], dict[str, Any]], tenant: str, record_id: str | None, label: str) -> dict[str, Any]:
        row = table.get((tenant, str(record_id or "")))
        if row is None:
            raise HTTPException(404, f"{label} not found")
        return row

    def _record_history(
        self,
        tenant: str,
        entity: str,
        record_id: str,
        operation: str,
        action: str,
        before: dict[str, Any] | None,
        after: dict[str, Any] | None,
    ) -> None:
        key = (tenant, entity, record_id)
        self._history.setdefault(key, []).append(
            {
                "operation": operation,
                "action": action,
                "occurred_at": self._now(),
                "before": copy.deepcopy(before),
                "after": copy.deepcopy(after),
            }
        )

    def _get_history(self, tenant: str, entity: str, record_id: str | None) -> list[dict[str, Any]]:
        if record_id is None:
            raise HTTPException(422, "A record ID is required for history")
        return copy.deepcopy(self._history.get((tenant, entity, record_id), []))

    def _apply_deltas(self, tenant: str, deltas: dict[tuple[str, str], Decimal]) -> None:
        for (product_id, warehouse_id), delta in deltas.items():
            key = (tenant, product_id, warehouse_id)
            self._balances[key] = self._balances.get(key, Decimal("0")) + delta
            self._balance_updated_at[key] = self._now()
            self._stock_row(tenant, product_id, warehouse_id)

    @staticmethod
    def _add_delta(
        deltas: dict[tuple[str, str], Decimal], product_id: str, warehouse_id: str, delta: Decimal
    ) -> None:
        key = (product_id, warehouse_id)
        deltas[key] = deltas.get(key, Decimal("0")) + delta

    @staticmethod
    def _decimal(
        value: Any,
        field: str,
        *,
        minimum: Decimal | None = None,
        maximum: Decimal | None = None,
        allow_negative: bool = False,
    ) -> Decimal:
        try:
            result = Decimal(str(value))
        except (InvalidOperation, ValueError, TypeError):
            raise HTTPException(422, f"{field} must be numeric") from None
        if not result.is_finite():
            raise HTTPException(422, f"{field} must be finite")
        if not allow_negative and minimum is not None and result < minimum:
            raise HTTPException(422, f"{field} must be at least {minimum}")
        if minimum is not None and allow_negative and result == 0:
            return result
        if maximum is not None and result > maximum:
            raise HTTPException(422, f"{field} must be at most {maximum}")
        return result

    @staticmethod
    def _public(row: dict[str, Any]) -> dict[str, Any]:
        return {key: value for key, value in row.items() if not key.startswith("_")}


    @staticmethod
    def _envelope(
        operation: str,
        *,
        items: list[Any] | None = None,
        item: dict[str, Any] | None = None,
        **extra: Any,
    ) -> dict[str, Any]:
        result: dict[str, Any] = {"mode": "in_memory_smoke", "operation": operation, **extra}
        if items is not None:
            result["items"] = items
        if item is not None:
            result["item"] = item
        return result

    @staticmethod
    def _now() -> str:
        return datetime.now(timezone.utc).isoformat()


from typing import Any

from fastapi import HTTPException

from .contracts import SettingsActor


class InventoryDatabaseUnavailable(ConnectionError):
    """PostgreSQL adapter raises this only for connection/availability failures."""


class PrimaryWithMemoryFallback:
    """Use PostgreSQL first; optionally route an unavailable request to memory.

    Memory mutation fallback is intended only for local tests. Switching back to
    PostgreSQL does not merge in-memory writes; durable replay needs idempotency
    and reconciliation contracts that are not defined yet.
    """

    def __init__(
        self,
        *,
        primary: Any | None,
        memory: Any,
        fallback_reads: bool = True,
        fallback_writes: bool = False,
    ) -> None:
        self.primary = primary
        self.memory = memory
        self.fallback_reads = fallback_reads
        self.fallback_writes = fallback_writes

    async def execute(
        self,
        operation: str,
        *,
        actor: SettingsActor,
        tenant_id: str,
        resource_id: str | None = None,
        payload: dict[str, Any] | None = None,
        query: dict[str, str] | None = None,
    ) -> Any:
        if self.primary is None:
            return await self.memory.execute(
                operation,
                actor=actor,
                tenant_id=tenant_id,
                resource_id=resource_id,
                payload=payload,
                query=query,
            )

        try:
            return await self.primary.execute(
                operation,
                actor=actor,
                tenant_id=tenant_id,
                resource_id=resource_id,
                payload=payload,
                query=query,
            )
        except InventoryDatabaseUnavailable as exc:
            if self._is_read(operation):
                if not self.fallback_reads:
                    raise HTTPException(503, "Inventory database is unavailable") from exc
            elif not self.fallback_writes:
                raise HTTPException(
                    503,
                    "Inventory database is unavailable; writes were not redirected to temporary memory",
                ) from exc

            response = await self.memory.execute(
                operation,
                actor=actor,
                tenant_id=tenant_id,
                resource_id=resource_id,
                payload=payload,
                query=query,
            )
            if isinstance(response, dict):
                response["storage_mode"] = "in_memory_fallback"
            return response

    @staticmethod
    def _is_read(operation: str) -> bool:
        return operation.endswith((".list", ".read"))
