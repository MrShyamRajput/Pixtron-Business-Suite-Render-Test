"""Existing stock levels repository implementation."""
from __future__ import annotations
from typing import Any
from decimal import Decimal
from fastapi import HTTPException
from uuid import NAMESPACE_URL
from uuid import uuid5


class StockLevelsRepositoryMixin:
    def _stock_levels_operation(
        self,
        operation: str,
        tenant: str,
        resource_id: str | None,
        payload: dict[str, Any],
        query: dict[str, str],
    ) -> dict[str, Any]:
        if operation == "inventory.stock_levels.list":
            rows = self._stock_rows(tenant)
            search = str(query.get("search", "")).casefold().strip()
            category = str(query.get("category", "")).casefold().strip()
            warehouse_filter = query.get("warehouse_id")
            status = str(query.get("stock_status", query.get("status", ""))).casefold().replace(" ", "_")
            if search:
                rows = [row for row in rows if search in " ".join(str(row.get(k, "") or "") for k in ("product_name", "product_sku", "part_number", "category", "warehouse_name")).casefold()]
            if category:
                rows = [row for row in rows if str(row.get("category", "")).casefold() == category]
            if warehouse_filter:
                rows = [row for row in rows if row["warehouse_id"] == warehouse_filter]
            if status:
                if status not in {"in_stock", "low_stock", "out_of_stock"}:
                    raise HTTPException(422, "stock_status must be in_stock, low_stock, or out_of_stock")
                status_label = {"in_stock": "In Stock", "low_stock": "Low Stock", "out_of_stock": "Out of Stock"}[status]
                rows = [row for row in rows if row["stock_status"] == status_label]
            rows, pagination = self._sort_and_page(rows, query, allowed_sort={"product_name", "product_sku", "category", "warehouse_name", "on_hand_stock", "reserved_stock", "available_stock", "minimum_stock", "stock_status", "last_updated"})
            return self._envelope(operation, items=rows, pagination=pagination)
        if operation == "inventory.stock_levels.product.read":
            self._require_product(tenant, resource_id, require_active=False)
            return self._envelope(operation, items=self._stock_rows(tenant, product_id=resource_id))
        if operation == "inventory.stock_levels.warehouse.read":
            self._require_warehouse(tenant, resource_id, require_active=False)
            return self._envelope(operation, items=self._stock_rows(tenant, warehouse_id=resource_id))
        if operation == "inventory.stock_levels.availability.read":
            product_id = query.get("product_id")
            warehouse_id = query.get("warehouse_id")
            if not product_id:
                raise HTTPException(422, "product_id query parameter is required")
            self._require_product(tenant, product_id, require_active=False)
            if warehouse_id:
                self._require_warehouse(tenant, warehouse_id, require_active=False)
            return self._envelope(operation, items=self._stock_rows(tenant, product_id, warehouse_id))
        if operation == "inventory.stock_levels.low_stock.list":
            rows = [row for row in self._stock_rows(tenant) if row["available_stock"] <= 0 or (row["minimum_stock"] > 0 and row["available_stock"] < row["minimum_stock"])]
            search = str(query.get("search", "")).casefold().strip()
            category = str(query.get("category", "")).casefold().strip()
            warehouse_filter = query.get("warehouse_id")
            if search:
                rows = [row for row in rows if search in " ".join(str(row.get(key, "") or "") for key in ("product_name", "product_sku", "part_number", "category", "warehouse_name")).casefold()]
            if category:
                rows = [row for row in rows if str(row.get("category", "")).casefold() == category]
            if warehouse_filter:
                rows = [row for row in rows if row["warehouse_id"] == warehouse_filter]
            rows, pagination = self._sort_and_page(rows, query, allowed_sort={"product_name", "product_sku", "available_stock", "minimum_stock", "warehouse_name", "last_updated"})
            return self._envelope(operation, items=rows, pagination=pagination)
        if operation == "inventory.stock_levels.threshold.update":
            if resource_id is None or (tenant, resource_id) not in self._level_keys:
                raise HTTPException(404, "Stock level not found")
            if "minimum_stock" not in payload:
                raise HTTPException(422, "minimum_stock is required")
            minimum = self._decimal(payload["minimum_stock"], "minimum_stock", minimum=Decimal("0"))
            key = self._level_keys[(tenant, resource_id)]
            self._require_product(tenant, key[1], require_active=False)
            self._require_warehouse(tenant, key[2], require_active=False)
            self._minimums[key] = minimum
            self._balance_updated_at[key] = self._now()
            return self._envelope(operation, item=self._stock_row(tenant, *key[1:]))
        raise HTTPException(404, "Unknown stock-level operation")

    def _stock_levels_summary(self, tenant: str, query: dict[str, str] | None = None) -> dict[str, Any]:
        query = query or {}
        warehouse_id = query.get("warehouse_id")
        if warehouse_id:
            self._require_warehouse(tenant, warehouse_id, require_active=False)
        rows = self._stock_rows(tenant, warehouse_id=warehouse_id)
        totals: dict[str, Decimal] = {}
        products = {
            row["id"]: row for (t, _), row in self._products.items()
            if t == tenant and not row["_archived"] and row.get("item_type", "product") == "product" and row.get("product_family", "hardware") == "hardware"
        }
        for product_id in products:
            totals[product_id] = Decimal("0")
        for row in rows:
            product_id = row["product_id"]
            totals[product_id] = totals.get(product_id, Decimal("0")) + Decimal(str(row["available_stock"]))
        counts = {"In Stock": 0, "Low Stock": 0, "Out of Stock": 0}
        for product_id, available in totals.items():
            minimum = Decimal(str(products[product_id].get("minimum_stock", 0)))
            value = "Out of Stock" if available <= 0 else "Low Stock" if minimum > 0 and available < minimum else "In Stock"
            counts[value] += 1
        summary = {
            "total_products": len(totals),
            "in_stock": counts["In Stock"],
            "low_stock": counts["Low Stock"],
            "out_of_stock": counts["Out of Stock"],
        }
        summary.update({"totalProducts": summary["total_products"], "inStock": summary["in_stock"], "lowStock": summary["low_stock"], "outOfStock": summary["out_of_stock"]})
        return self._envelope("inventory.stock_levels.summary.read", item=summary)

    def _stock_rows(
        self, tenant: str, product_id: str | None = None, warehouse_id: str | None = None
    ) -> list[dict[str, Any]]:
        products = [row for (t, _), row in self._products.items() if t == tenant and not row["_archived"] and row.get("item_type", "product") == "product" and row.get("product_family", "hardware") == "hardware"]
        warehouses = [row for (t, _), row in self._warehouses.items() if t == tenant and not row["_archived"]]
        if product_id:
            products = [row for row in products if row["id"] == product_id]
        if warehouse_id:
            warehouses = [row for row in warehouses if row["id"] == warehouse_id]
        rows = []
        for product in products:
            for warehouse in warehouses:
                rows.append(self._stock_row(tenant, product["id"], warehouse["id"]))
        return rows

    def _stock_row(self, tenant: str, product_id: str, warehouse_id: str) -> dict[str, Any]:
        key = (tenant, product_id, warehouse_id)
        level_id = self._level_ids.setdefault(key, str(uuid5(NAMESPACE_URL, "|".join(key))))
        self._level_keys[(tenant, level_id)] = key
        on_hand = self._balances.get(key, Decimal("0"))
        reserved = self._reserved.get(key, Decimal("0"))
        product = self._products.get((tenant, product_id), {})
        minimum = self._minimums.get(key, Decimal(str(product.get("minimum_stock", 0))))
        warehouse = self._warehouses.get((tenant, warehouse_id), {})
        available = max(Decimal("0"), on_hand - reserved)
        status = "Out of Stock" if available <= 0 else "Low Stock" if minimum > 0 and available < minimum else "In Stock"
        return {
            "id": level_id,
            "tenant_id": tenant,
            "product_id": product_id,
            "product_sku": product.get("sku"),
            "product_name": product.get("name", product.get("sku")),
            "part_number": product.get("part_number"),
            "category": product.get("category"),
            "item_type": product.get("item_type", "product"),
            "warehouse_id": warehouse_id,
            "warehouse_name": warehouse.get("name"),
            "on_hand_stock": float(on_hand),
            "physical_quantity": float(on_hand),
            "reserved_stock": float(reserved),
            "reserved_quantity": float(reserved),
            "available_stock": float(available),
            "available_quantity": float(available),
            "minimum_stock": float(minimum),
            "stock_status": status,
            "last_updated": self._balance_updated_at.get(key),
            "productName": product.get("name", product.get("sku")),
            "sku": product.get("sku"),
            "partNumber": product.get("part_number"),
            "warehouseId": warehouse_id,
            "warehouseName": warehouse.get("name"),
            "physicalQuantity": float(on_hand),
            "reservedQuantity": float(reserved),
            "availableQuantity": float(available),
            "minimumStock": float(minimum),
            "stockStatus": status,
            "lastUpdated": self._balance_updated_at.get(key),
        }
