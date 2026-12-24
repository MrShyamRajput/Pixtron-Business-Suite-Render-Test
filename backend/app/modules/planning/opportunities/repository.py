"""Existing opportunities repository implementation."""
from __future__ import annotations
from fastapi import HTTPException
from datetime import date
import re
from uuid import UUID, uuid4


class OpportunitiesRepositoryMixin:
    def _create_plan_from_opportunity(self, tenant, body, now, actor):
        allowed = {"opportunity_id", "source_opportunity_id", "stage", "opportunity_name", "account_name", "amount",
                   "close_date", "assigned_to", "priority", "notes", "created_by"}
        self._only(body, allowed, "opportunity stage event")
        opportunity_id = self._text(body, "opportunity_id", required=True, max_len=160)
        source_opportunity_id = body.get("source_opportunity_id")
        if source_opportunity_id is not None:
            try:
                source_opportunity_id = str(UUID(str(source_opportunity_id)))
            except (TypeError, ValueError, AttributeError) as exc:
                raise HTTPException(422, "source_opportunity_id must be a UUID") from exc
        stage = self._text(body, "stage", required=True, max_len=80)
        if stage.casefold().replace("_", " ").replace("-", " ").strip() != "closed won":
            return self._envelope("planning.opportunities.stage_event", accepted=False,
                reason="stage_not_closed_won", opportunity_id=opportunity_id)
        match = re.fullmatch(r"OPP/WON/([A-Za-z0-9-]+(?:/[A-Za-z0-9-]+)*)", opportunity_id)
        if not match:
            raise HTTPException(422, "opportunity_id must use OPP/WON/<opportunity-number> format")
        planning_reference = f"PLN/{match.group(1)}"
        existing = next((row for (t, _), row in self.plans.items()
                         if t == tenant and ((source_opportunity_id and row.get("source_opportunity_id") == source_opportunity_id)
                                             or (not source_opportunity_id and row.get("opportunity_id") == opportunity_id))), None)
        if existing:
            return self._envelope("planning.opportunities.stage_event", item=existing,
                                  accepted=True, idempotent_replay=True)
        name = self._text(body, "opportunity_name", required=True, max_len=200)
        priority = body.get("priority", "normal")
        if priority not in {"low", "normal", "high", "urgent"}:
            raise HTTPException(422, "priority must be low, normal, high, or urgent")
        amount = body.get("amount")
        if amount is not None:
            try:
                amount = float(amount)
            except (TypeError, ValueError) as exc:
                raise HTTPException(422, "amount must be numeric") from exc
            if not (amount >= 0 and amount < float("inf")):
                raise HTTPException(422, "amount must be a finite non-negative number")
        close_date = body.get("close_date")
        if close_date is not None:
            try:
                close_date = date.fromisoformat(str(close_date)[:10]).isoformat()
            except ValueError as exc:
                raise HTTPException(422, "close_date must be an ISO date") from exc
        account_name = self._optional_text(body, "account_name", 200)
        row = {"id": str(uuid4()), "tenant_id": tenant,
            "sales_order_id": None, "sales_order_item_id": None, "sales_order_number": None,
            "serial_number": None, "customer_id": None, "customer_name": account_name,
            "product_id": None, "product_name": None, "quantity": 1,
            "opportunity_id": opportunity_id, "source_opportunity_id": source_opportunity_id,
            "opportunity_name": name,
            "planning_reference": planning_reference, "account_name": account_name,
            "opportunity_amount": amount, "opportunity_close_date": close_date,
            "assigned_to": self._optional_text(body, "assigned_to", 200),
            "title": name, "priority": priority,
            "notes": self._optional_text(body, "notes", 4000),
            "workflow_type": "new_project", "status": "requirements", "customization": None,
            "created_by": actor.subject_id, "created_at": now, "updated_at": now,
            "completed_at": None}
        self.plans[(tenant, row["id"])] = row
        return self._envelope("planning.opportunities.stage_event", item=row, accepted=True)
