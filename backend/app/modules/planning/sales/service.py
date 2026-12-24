"""Existing sales service implementation."""
from __future__ import annotations
from typing import Any
from fastapi import HTTPException
from ..contracts import SettingsActor


class SalesServiceMixin:
    async def _sales_serials(self, actor: SettingsActor, tenant_id: str, sales_order_id: str) -> list[dict[str, Any]]:
        if self.integrations is None:
            raise HTTPException(503, "Sales integration is not configured")
        result = await self.integrations.dispatch("sales", "sales_order.serial_items.list",
            actor=actor, tenant_id=tenant_id, payload={"sales_order_id": sales_order_id})
        if isinstance(result, dict) and isinstance(result.get("item"), dict):
            result = result["item"]
        if not isinstance(result, dict) or not isinstance(result.get("items"), list):
            raise HTTPException(502, "Sales serial-items integration returned an invalid response")
        return [row for row in result["items"] if isinstance(row, dict) and isinstance(row.get("serial_number"), str) and row["serial_number"].strip()]

    async def _sales_order_items(self, actor: SettingsActor, tenant_id: str, sales_order_id: str) -> list[dict[str, Any]]:
        if self.integrations is None:
            raise HTTPException(503, "Sales integration is not configured")
        result = await self.integrations.dispatch("sales", "sales_order.items.list",
            actor=actor, tenant_id=tenant_id, payload={"sales_order_id": sales_order_id})
        if isinstance(result, dict) and isinstance(result.get("item"), dict):
            result = result["item"]
        if not isinstance(result, dict) or not isinstance(result.get("items"), list):
            raise HTTPException(502, "Sales order-items integration returned an invalid response")
        return [row for row in result["items"] if isinstance(row, dict)]
