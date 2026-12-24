"""Existing summary repository implementation."""
from __future__ import annotations
from typing import Any
from decimal import Decimal
from decimal import ROUND_HALF_UP


class SummaryRepositoryMixin:
    def _summary_operation(self, tenant: str) -> dict[str, Any]:
        stock_rows = self._stock_rows(tenant)
        low_stock = {
            row["product_id"]
            for row in stock_rows
            if row["minimum_stock"] > 0 and row["on_hand_stock"] < row["minimum_stock"]
        }
        positive_stock = {row["product_id"] for row in stock_rows if row["on_hand_stock"] > 0}
        sales_value = Decimal("0")
        purchase_value = Decimal("0")
        for row in stock_rows:
            product = self._products.get((tenant, row["product_id"]))
            if not product:
                continue
            quantity = self._balances.get((tenant, row["product_id"], row["warehouse_id"]), Decimal("0"))
            tax_rate = Decimal(str(product.get("tax_rate", 0)))
            tax_multiplier = Decimal("1") + tax_rate / Decimal("100")
            sales_value += quantity * Decimal(str(product.get("selling_price", 0))) * tax_multiplier
            purchase_value += quantity * Decimal(str(product.get("purchase_price", 0))) * tax_multiplier
        summary = {
            "low_stock_count": len(low_stock),
            "positive_stock_count": len(positive_stock),
            "stock_value_sales_price": float(sales_value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
            "stock_value_purchase_price": float(purchase_value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
        }
        summary.update({"lowStockCount": summary["low_stock_count"], "positiveStockCount": summary["positive_stock_count"], "stockValueSalesPrice": summary["stock_value_sales_price"], "stockValuePurchasePrice": summary["stock_value_purchase_price"]})
        return self._envelope("inventory.summary.read", item=summary)
