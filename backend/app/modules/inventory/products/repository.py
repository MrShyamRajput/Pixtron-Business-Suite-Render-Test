"""Existing products repository implementation."""
from __future__ import annotations
from typing import Any
from decimal import Decimal
from fastapi import HTTPException
from decimal import ROUND_HALF_UP
import re
from uuid import uuid4


class ProductsRepositoryMixin:
    def _products_operation(
        self,
        operation: str,
        tenant: str,
        record_id: str | None,
        payload: dict[str, Any],
        query: dict[str, str],
    ) -> dict[str, Any]:
        if operation == "inventory.products.list":
            expected_family = query.get("product_family")
            rows = [self._product_public(row) for (t, _), row in self._products.items() if t == tenant and not row["_archived"] and (not expected_family or row.get("product_family", "hardware") == expected_family)]
            search = str(query.get("search", "")).strip().casefold()
            item_type = str(query.get("item_type", query.get("type", ""))).strip().casefold()
            category = str(query.get("category", "")).strip().casefold()
            status = str(query.get("status", "")).strip().casefold()
            version = str(query.get("version", "")).strip().casefold()
            if item_type and item_type not in {"product", "service", "software"}:
                raise HTTPException(422, "item_type must be product, service, or software")
            if status and status not in {"active", "inactive"}:
                raise HTTPException(422, "status must be active or inactive")
            if search:
                rows = [row for row in rows if search in " ".join(str(row.get(key, "")) for key in ("name", "sku", "part_number", "product_code", "category", "version")).casefold()]
            if item_type:
                rows = [row for row in rows if row["item_type"] == item_type]
            if category:
                rows = [row for row in rows if str(row.get("category", "")).casefold() == category]
            if status:
                rows = [row for row in rows if row["status"] == status]
            if version:
                rows = [row for row in rows if version in str(row.get("version", "")).casefold()]
            for row in rows:
                if row["item_type"] == "service":
                    row["available_quantity"] = None
                else:
                    row["available_quantity"] = float(sum(
                        self._balances.get((tenant, row["id"], warehouse_id), Decimal("0"))
                        - self._reserved.get((tenant, row["id"], warehouse_id), Decimal("0"))
                        for warehouse_tenant, warehouse_id in self._warehouses
                        if warehouse_tenant == tenant and not self._warehouses[(warehouse_tenant, warehouse_id)]["_archived"]
                    ))
                row["availableStock"] = row["available_quantity"]
            rows, pagination = self._sort_and_page(
                rows, query, allowed_sort={"name", "sku", "category", "version", "item_type", "type", "status", "purchase_price", "purchase_price_with_tax", "selling_price", "selling_price_with_tax", "tax_rate", "created_at", "available_quantity"}
            )
            return self._envelope(operation, items=rows, pagination=pagination)
        if operation == "inventory.products.categories.list":
            categories = sorted({row["category"] for (t, _), row in self._products.items() if t == tenant and not row["_archived"] and row.get("category")})
            return self._envelope(operation, items=categories)
        if operation == "inventory.products.create":
            requested_family = payload.get("product_family")
            if requested_family in {"hardware", "software"}:
                payload = self._normalize_ui_product_payload(payload, requested_family, creating=True)
            self._validate_product(payload, creating=True, tenant=tenant)
            payload = self._normalize_product_values(payload)
            record_id = str(uuid4())
            record = {**payload, "id": record_id, "tenant_id": tenant, "status": self._status(payload), "_archived": False}
            record.setdefault("item_type", "product")
            record.setdefault("name", record["sku"])
            record.setdefault("created_at", self._now())
            record.setdefault("product_family", "hardware")
            record.setdefault("_created_by", payload.get("_actor_id"))
            record["created_by"] = payload.get("_actor_id")
            record["is_active"] = record["status"] == "active"
            self._products[(tenant, record_id)] = record
            self._record_history(tenant, "product", record_id, operation, "created", None, self._product_public(record))
            return self._envelope(operation, item=self._product_public(record))

        if operation == "inventory.products.bulk_delete":
            ids = payload.get("ids")
            if not isinstance(ids, list) or not ids or not all(isinstance(item, str) and item for item in ids):
                raise HTTPException(422, "ids must be a non-empty array of product IDs")
            archived, blocked, missing = [], [], []
            for product_id in dict.fromkeys(ids):
                product = self._products.get((tenant, product_id))
                if product is None or product["_archived"]:
                    missing.append(product_id)
                    continue
                if product.get("product_family", "hardware") != payload.get("product_family", "hardware"):
                    blocked.append({"id": product_id, "reason": "Product belongs to a different catalog"})
                    continue
                reason = self._product_block_reason(tenant, product_id)
                if reason:
                    blocked.append({"id": product_id, "reason": reason})
                    continue
                before = self._product_public(product)
                product["_archived"] = True
                product["status"] = "inactive"
                product["is_active"] = False
                self._record_history(tenant, "product", product_id, operation, "archived", before, self._product_public(product))
                archived.append(product_id)
            return self._envelope(operation, item={"archived_ids": archived, "blocked": blocked, "not_found_ids": missing, "archived_count": len(archived)})

        row = self._get_entity(self._products, tenant, record_id, "Product")
        if operation == "inventory.products.read":
            detail = self._product_public(row)
            if row.get("product_family", "hardware") == "hardware":
                levels = self._stock_rows(tenant, product_id=record_id)
                detail["warehouseStock"] = [{"warehouseId": level["warehouse_id"], "warehouseName": level["warehouse_name"], "quantity": level["physical_quantity"], "reservedQuantity": level["reserved_quantity"], "availableQuantity": level["available_quantity"]} for level in levels]
                detail["availableStock"] = sum(level["available_quantity"] for level in levels)
                detail["totalPhysicalStock"] = sum(level["physical_quantity"] for level in levels)
                detail["totalReservedStock"] = sum(level["reserved_quantity"] for level in levels)
                detail["stockStatus"] = "Out of Stock" if detail["availableStock"] <= 0 else "Low Stock" if row.get("minimum_stock", 0) > 0 and detail["availableStock"] < row["minimum_stock"] else "In Stock"
                detail["projectUsage"] = self._related_records_for_product(tenant, record_id, "projects")
                detail["purchaseHistory"] = self._related_records_for_product(tenant, record_id, "purchase")
                detail["salesHistory"] = self._related_records_for_product(tenant, record_id, "sales")
            else:
                detail["relatedSales"] = self._relations_for_product(tenant, record_id, "sales")
                detail["relatedProjects"] = self._relations_for_product(tenant, record_id, "projects")
            return self._envelope(operation, item=detail)
        if operation == "inventory.products.history.list":
            return self._envelope(operation, items=self._get_history(tenant, "product", record_id))
        if operation == "inventory.products.update":
            if row["_archived"]:
                raise HTTPException(409, "Archived products cannot be updated")
            forbidden = {"warehouseStock", "warehouse_stock", "reservedStock", "reserved_stock", "purchaseHistory", "salesHistory", "projectUsage", "movementHistory", "createdBy", "created_at", "dateCreated", "previousStock", "updatedStock", "availableStock"}
            if forbidden & payload.keys():
                raise HTTPException(422, "Stock balances, movement history, and audit fields are server-managed")
            self._validate_product(payload, creating=False, tenant=tenant, current=row)
            requested_family = payload.get("product_family", row.get("product_family", "hardware"))
            if requested_family in {"hardware", "software"}:
                payload = self._normalize_ui_product_payload(payload, requested_family, creating=False)
            requested_type = str(payload.get("item_type", payload.get("type", row.get("item_type", "product")))).strip().lower()
            if requested_type in {"service", "software"} and row.get("item_type", "product") == "product":
                has_stock = any(
                    balance > 0 or self._reserved.get((t, product_id, warehouse_id), Decimal("0")) > 0
                    for (t, product_id, warehouse_id), balance in self._balances.items()
                    if t == tenant and product_id == record_id
                )
                if has_stock:
                    raise HTTPException(409, "A product with stock or reservations cannot be changed to a service")
            payload = self._normalize_product_values(payload)
            before = self._product_public(row)
            row.update(payload)
            if payload.get("_actor_id"):
                row["_updated_by"] = payload["_actor_id"]
            if "item_type" in payload:
                row["item_type"] = payload["item_type"]
            if "status" in payload or "is_active" in payload:
                row["status"] = self._status(payload, current=row.get("status", "active"))
                row["is_active"] = row["status"] == "active"
            self._record_history(tenant, "product", record_id, operation, "updated", before, self._product_public(row))
            return self._envelope(operation, item=self._product_public(row))
        if operation == "inventory.products.status.update":
            before = self._product_public(row)
            row = self._set_status(row, payload, "Product")
            row["_updated_by"] = payload.get("_actor_id")
            self._record_history(tenant, "product", record_id, operation, "status_changed", before, self._product_public(row))
            return self._envelope(operation, item=self._product_public(row))
        if operation == "inventory.products.archive":
            if row["_archived"]:
                raise HTTPException(409, "Product is already archived")
            reason = self._product_block_reason(tenant, record_id)
            if reason:
                raise HTTPException(409, reason)
            before = self._product_public(row)
            row["_archived"] = True
            row["status"] = "inactive"
            row["is_active"] = False
            row["_updated_by"] = payload.get("_actor_id")
            self._record_history(tenant, "product", record_id, operation, "archived", before, self._product_public(row))
            return self._envelope(operation, item=self._product_public(row))
        raise HTTPException(404, "Unknown product operation")

    def _normalize_ui_product_payload(
        self, payload: dict[str, Any], family: str, *, creating: bool
    ) -> dict[str, Any]:
        normalized = dict(payload)
        normalized.pop("product_family", None)
        actor_id = normalized.pop("_actor_id", None)
        for server_field in ("createdBy", "created_by", "dateCreated", "created_at", "warehouseStock", "reservedStock", "reserved_stock", "purchaseHistory", "salesHistory", "projectUsage", "previousStock", "updatedStock", "availableStock"):
            normalized.pop(server_field, None)
        aliases = {
            "productName": "name",
            "softwareName": "name",
            "partNumber": "part_number",
            "productCode": "sku",
            "productType": "product_type",
            "productVersion": "version",
            "taxRate": "tax_rate",
            "imageUrl": "image_reference",
            "minimumStock": "minimum_stock",
            "reservedStock": "reserved_stock",
            "pinCode": "pin_code",
            "contactPerson": "contact_person",
            "contactNumber": "contact_number",
        }
        for source, target in aliases.items():
            if source in normalized:
                if target in normalized and normalized[source] != normalized[target]:
                    raise HTTPException(422, f"{source} conflicts with {target}")
                normalized[target] = normalized.pop(source)
        for source, target in (("cost", "purchase_price"), ("price", "selling_price")):
            if source in normalized:
                if target in normalized and normalized[source] != normalized[target]:
                    raise HTTPException(422, f"{source} conflicts with {target}")
                normalized[target] = normalized.pop(source)
        if creating:
            if not normalized.get("name"):
                label = "productName" if family == "hardware" else "softwareName"
                raise HTTPException(422, f"{label} is required")
            if "selling_price" not in normalized:
                raise HTTPException(422, "price is required")
            if not normalized.get("sku"):
                normalized["sku"] = ("HW" if family == "hardware" else "SW") + "-" + uuid4().hex[:12].upper()
        if creating:
            normalized.setdefault("category", "Other")
            normalized.setdefault("unit", "Piece" if family == "hardware" else "license")
            normalized.setdefault("purchase_price", 0)
            normalized.setdefault("tax_rate", 0)
        normalized["product_family"] = family
        if family == "hardware":
            if "product_type" in normalized:
                hardware_type = str(normalized["product_type"]).strip().casefold()
                if hardware_type not in {"good", "service"}:
                    raise HTTPException(422, "productType must be Good or Service")
                normalized["item_type"] = "service" if hardware_type == "service" else "product"
            elif creating:
                normalized["item_type"] = "product"
        else:
            normalized["item_type"] = "software"
        if creating and family == "hardware":
            normalized.setdefault("product_type", "Good")
        if family == "hardware":
            if creating:
                normalized.setdefault("minimum_stock", 10)
                normalized.setdefault("reserved_stock", 0)
        if family == "software":
            if creating or "version" in normalized or "product_version" in normalized:
                normalized["version"] = normalized.get("version", normalized.get("product_version"))
            if creating or "edition" in normalized:
                normalized["edition"] = normalized.get("edition")
            if creating or "name" in normalized:
                normalized["software_name"] = normalized.get("name")
            if creating or "sku" in normalized:
                normalized["product_code"] = normalized.get("sku")
            normalized.pop("product_version", None)
        currency = str(normalized.get("currency", "INR")).upper()
        if currency not in {"INR", "USD", "EUR"}:
            raise HTTPException(422, "currency must be INR, USD, or EUR")
        normalized["currency"] = currency
        if "tax_rate" in normalized and self._decimal(normalized["tax_rate"], "tax_rate", minimum=Decimal("0")) not in {Decimal("0"), Decimal("5"), Decimal("12"), Decimal("18"), Decimal("28")}:
            raise HTTPException(422, "taxRate must be one of 0, 5, 12, 18, or 28")
        status = str(normalized.get("status", "active")).lower()
        normalized["status"] = {"active": "active", "inactive": "inactive"}.get(status, status)
        if actor_id:
            normalized["_actor_id"] = actor_id
        return normalized

    def _validate_product(
        self, payload: dict[str, Any], *, creating: bool, tenant: str, current: dict[str, Any] | None = None
    ) -> None:
        if creating and not str(payload.get("sku", "")).strip():
            raise HTTPException(422, "sku is required")
        if creating:
            required = {"category", "unit", "purchase_price", "selling_price", "tax_rate"}
            missing = sorted(required - payload.keys())
            if missing:
                raise HTTPException(422, f"Missing required product fields: {', '.join(missing)}")
        if "sku" in payload:
            if not isinstance(payload["sku"], str):
                raise HTTPException(422, "sku must be a string")
            sku = str(payload["sku"]).strip()
            if not sku:
                raise HTTPException(422, "sku must not be empty")
            duplicate = any(t == tenant and row.get("sku", "").casefold() == sku.casefold() and row is not current for (t, _), row in self._products.items())
            if duplicate:
                raise HTTPException(409, "SKU already exists in this tenant")
        for field in ("category", "unit"):
            if field in payload and (not isinstance(payload[field], str) or not payload[field].strip()):
                raise HTTPException(422, f"{field} must be a non-empty string")
        if "name" in payload and (not isinstance(payload["name"], str) or not payload["name"].strip()):
            raise HTTPException(422, "name must be a non-empty string")
        if "contact" in payload and payload["contact"] is not None:
            if not isinstance(payload["contact"], str):
                raise HTTPException(422, "contact must be a string")
            contact = payload["contact"].strip()
            is_contact_name = re.fullmatch(r"[A-Za-z][A-Za-z .'-]*", contact)
            is_contact_email = re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", contact)
            if contact and not (is_contact_name or is_contact_email):
                raise HTTPException(422, "contact must be a valid name or email address")
        if "contact_number" in payload and payload["contact_number"] is not None and payload["contact_number"] != "":
            if not isinstance(payload["contact_number"], str) or not re.fullmatch(r"\d{10}", payload["contact_number"]):
                raise HTTPException(422, "contactNumber must contain exactly 10 digits")
        item_type = str(payload.get("item_type", payload.get("type", current.get("item_type", "product") if current else "product"))).strip().lower()
        if item_type not in {"product", "service", "software"}:
            raise HTTPException(422, "item_type must be product, service, or software")
        if "image_reference" in payload and payload["image_reference"] is not None and not isinstance(payload["image_reference"], str):
            raise HTTPException(422, "image_reference must be a string or null")
        for field in ("purchase_price", "selling_price"):
            if field in payload:
                self._decimal(payload[field], field, minimum=Decimal("0"))
        if "tax_rate" in payload:
            self._decimal(payload["tax_rate"], "tax_rate", minimum=Decimal("0"), maximum=Decimal("100"))
        if "status" in payload:
            self._status(payload)

    @classmethod
    def _normalize_product_values(cls, payload: dict[str, Any]) -> dict[str, Any]:
        normalized = dict(payload)
        if "type" in normalized:
            if "item_type" in normalized and normalized["type"] != normalized["item_type"]:
                raise HTTPException(422, "type and item_type must match when both are provided")
            normalized.setdefault("item_type", normalized.pop("type"))
            normalized.pop("type", None)
        if "item_type" in normalized:
            normalized["item_type"] = str(normalized["item_type"]).strip().lower()
        for field in ("purchase_price", "selling_price", "tax_rate"):
            if field in normalized:
                normalized[field] = float(cls._decimal(normalized[field], field, minimum=Decimal("0")))
        return normalized

    @classmethod
    def _product_public(cls, row: dict[str, Any]) -> dict[str, Any]:
        result = cls._public(row)
        result.setdefault("item_type", "product")
        result.setdefault("type", result["item_type"])
        result.setdefault("name", result.get("sku"))
        result["productFamily"] = result.get("product_family", "hardware")
        result["productName"] = result["name"] if result.get("product_family", "hardware") == "hardware" else None
        result["softwareName"] = result["name"] if result.get("product_family") == "software" else None
        result["partNumber"] = result.get("part_number")
        result["productCode"] = result.get("product_code", result.get("sku")) if result.get("product_family") == "software" else None
        result["productType"] = result.get("product_type", "Good") if result.get("product_family", "hardware") == "hardware" else None
        result["contactNumber"] = result.get("contact_number", "")
        result["currency"] = result.get("currency", "INR")
        result["cost"] = result.get("purchase_price")
        result["price"] = result.get("selling_price")
        result["taxRate"] = result.get("tax_rate", 0)
        result["imageUrl"] = result.get("image_reference")
        result["minimumStock"] = result.get("minimum_stock", 0)
        result["reservedStock"] = result.get("reserved_stock", 0)
        result["createdBy"] = result.get("created_by") or result.get("_created_by")
        result["updatedBy"] = result.get("_updated_by")
        result["dateCreated"] = result.get("created_at")
        result["uiStatus"] = str(result.get("status", "active")).title()
        tax_rate = Decimal(str(result.get("tax_rate", 0)))
        multiplier = Decimal("1") + tax_rate / Decimal("100")
        for source, target in (
            ("selling_price", "selling_price_with_tax"),
            ("purchase_price", "purchase_price_with_tax"),
        ):
            if result.get(source) is not None:
                amount = Decimal(str(result[source])) * multiplier
                result[target] = float(amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
        if result.get("selling_price_with_tax") is not None:
            result["priceWithTax"] = result["selling_price_with_tax"]
        if result.get("purchase_price_with_tax") is not None:
            result["costWithTax"] = result["purchase_price_with_tax"]
        if result.get("product_family", "hardware") == "hardware":
            result.setdefault("availableStock", result.get("available_quantity", 0))
        return result
