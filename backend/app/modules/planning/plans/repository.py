"""Existing plans repository implementation."""
from __future__ import annotations
from fastapi import HTTPException
from uuid import uuid4


class PlansRepositoryMixin:
    def _create_plan(self, tenant, body, now):
        self._only(body, {"sales_order_id", "sales_order_item_id", "serial_number", "customer_id",
            "customer_name", "product_id", "product_name", "quantity", "sales_order_number",
            "title", "priority", "notes", "idempotency_key", "created_by"}, "Sales plan")
        serial = self._text(body, "serial_number", required=True, max_len=120)
        order_item_id = self._text(body, "sales_order_item_id", required=True, max_len=120)
        key = body.get("idempotency_key")
        if key:
            if not isinstance(key, str) or not key.strip() or len(key) > 200:
                raise HTTPException(422, "Idempotency-Key must be a non-empty value of at most 200 characters")
            old = self.idempotency.get((tenant, key))
            if old:
                old_serial, old_order_item, old_order, old_id = old
                if (old_serial, old_order_item, old_order) != (serial, order_item_id, body.get("sales_order_id")) or (tenant, old_id) not in self.plans:
                    raise HTTPException(409, "Idempotency-Key was already used for a different request")
                return self._envelope("planning.plans.create_from_sales",
                    item=self.plans[(tenant, old_id)], idempotent_replay=True)
        if not body.get("sales_order_id") or not body.get("customer_id") or not body.get("product_id"):
            raise HTTPException(502, "Sales serial item is missing required order, customer, or product references")
        if any(t == tenant and row.get("serial_number") and row["serial_number"].casefold() == serial.casefold() for (t, _), row in self.plans.items()):
            raise HTTPException(409, "A Planning record already exists for this serial number")
        if body.get("priority", "normal") not in {"low", "normal", "high", "urgent"}:
            raise HTTPException(422, "priority must be low, normal, high, or urgent")
        row = {"id": str(uuid4()), "tenant_id": tenant, "sales_order_id": body["sales_order_id"],
            "sales_order_item_id": order_item_id, "sales_order_number": body.get("sales_order_number"),
            "serial_number": serial, "customer_id": body["customer_id"], "customer_name": body.get("customer_name"),
            "product_id": body["product_id"], "product_name": body.get("product_name"),
            "quantity": body.get("quantity", 1), "title": body.get("title") or body.get("product_name") or f"Plan {serial}",
            "priority": body.get("priority", "normal"), "notes": body.get("notes"),
            "workflow_type": "existing_product_customization", "status": "customization", "customization": None, "created_by": body.get("created_by"),
            "created_at": now, "updated_at": now, "completed_at": None}
        self.plans[(tenant, row["id"])] = row
        if key: self.idempotency[(tenant, key)] = (serial, order_item_id, body["sales_order_id"], row["id"])
        return self._envelope("planning.plans.create_from_sales", item=row)

    def _create_project_plan(self, tenant, body, now):
        self._only(body, {"sales_order_id", "sales_order_item_id", "customer_id", "customer_name",
            "product_id", "product_name", "quantity", "sales_order_number", "workflow_type",
            "title", "priority", "notes", "idempotency_key", "created_by"}, "Sales project")
        order_id = self._text(body, "sales_order_id", required=True, max_len=120)
        order_item_id = self._text(body, "sales_order_item_id", required=True, max_len=120)
        if body.get("workflow_type") != "new_project":
            raise HTTPException(422, "workflow_type must be new_project")
        if not body.get("customer_id") or not body.get("product_id"):
            raise HTTPException(502, "Sales order item is missing required customer or product references")
        key = body.get("idempotency_key")
        if key:
            if not isinstance(key, str) or not key.strip() or len(key) > 200:
                raise HTTPException(422, "Idempotency-Key must be a non-empty value of at most 200 characters")
            old = self.idempotency.get((tenant, key))
            if old:
                _old_serial, old_order_item, old_order, old_id = old
                if old_order_item != order_item_id or old_order != order_id or (tenant, old_id) not in self.plans:
                    raise HTTPException(409, "Idempotency-Key was already used for a different request")
                return self._envelope("planning.plans.create_project_from_sales", item=self.plans[(tenant, old_id)], idempotent_replay=True)
        if any(t == tenant and row["sales_order_id"] == order_id and row["sales_order_item_id"] == order_item_id for (t, _), row in self.plans.items()):
            raise HTTPException(409, "A Planning project already exists for this Sales order item")
        priority = body.get("priority", "normal")
        if priority not in {"low", "normal", "high", "urgent"}:
            raise HTTPException(422, "priority must be low, normal, high, or urgent")
        title = body.get("title") or body.get("product_name") or f"Project {body.get('sales_order_number') or order_id}"
        row = {"id": str(uuid4()), "tenant_id": tenant, "sales_order_id": order_id,
            "sales_order_item_id": order_item_id, "sales_order_number": body.get("sales_order_number"),
            "serial_number": None, "customer_id": body["customer_id"], "customer_name": body.get("customer_name"),
            "product_id": body["product_id"], "product_name": body.get("product_name"),
            "quantity": body.get("quantity", 1), "title": self._text({"title": title}, "title", required=True, max_len=200),
            "workflow_type": "new_project", "priority": priority,
            "notes": self._optional_text(body, "notes", 4000), "status": "requirements",
            "customization": None, "created_by": body.get("created_by"),
            "created_at": now, "updated_at": now, "completed_at": None}
        self.plans[(tenant, row["id"])] = row
        if key:
            self.idempotency[(tenant, key)] = (None, order_item_id, order_id, row["id"])
        return self._envelope("planning.plans.create_project_from_sales", item=row)

    def _plans(self, op, tenant, rid, body, now, actor):
        row = self._get(self.plans, tenant, rid, "Planning record")
        if op == "planning.plans.read": return self._envelope(op, item=row)
        if op == "planning.plans.update":
            self._only(body, {"title", "priority", "notes"}, "Planning record")
            if row["status"] in {"completed", "cancelled"}: raise HTTPException(409, "A closed Planning record cannot be edited")
            if "title" in body: row["title"] = self._text(body, "title", required=True, max_len=200)
            if "priority" in body:
                if body["priority"] not in {"low", "normal", "high", "urgent"}: raise HTTPException(422, "Invalid priority")
                row["priority"] = body["priority"]
            if "notes" in body: row["notes"] = self._optional_text(body, "notes", 4000)
            row["updated_at"] = now
            return self._envelope(op, item=row)
        if op == "planning.plans.complete":
            self._only(body, {"completion_summary", "verification_reference"}, "completion")
            summary = self._text(body, "completion_summary", required=True, max_len=4000)
            work = [w for (t, _), w in self.work_items.items() if t == tenant and w["plan_id"] == row["id"] and not w["archived"]]
            requirements = [r for (t, _), r in self.requirements.items() if t == tenant and r["plan_id"] == row["id"] and not r["archived"]]
            if not work or any(w["status"] != "completed" for w in work):
                raise HTTPException(409, "All scheduled software and hardware work items must be completed first")
            if any(r["status"] != "verified" for r in requirements):
                raise HTTPException(409, "All active requirements must be verified before completion")
            row.update(status="completed", completed_at=now, completion_summary=summary,
                       verification_reference=body.get("verification_reference"), updated_at=now,
                       completed_by=actor.subject_id)
            return self._envelope(op, item=row)
        raise HTTPException(404, "Unknown Planning record operation")
