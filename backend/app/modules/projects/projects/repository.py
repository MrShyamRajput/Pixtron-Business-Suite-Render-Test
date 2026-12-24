"""Existing projects repository implementation."""
from __future__ import annotations
from fastapi import HTTPException


class ProjectsRepositoryMixin:
    def _projects(self, op, tenant, rid, body, now, actor):
        if op == "projects.list":
            return self._envelope(op, items=self._list("projects", tenant))
        if op == "projects.create":
            self._only_fields(body, {"name", "customer_id", "sales_order_id", "type", "description",
                "priority", "start_date", "deadline", "budget", "status", "manager_employee_id",
                "planning_plan_id", "planning_reference", "opportunity_id"}, "project")
            self._string_fields(body, {"name", "customer_id", "sales_order_id", "type", "description",
                "priority", "status", "manager_employee_id", "planning_plan_id", "planning_reference",
                "opportunity_id"}, "project", required={"name"})
            planning_plan_id = body.get("planning_plan_id")
            if planning_plan_id:
                existing = next((row for row in self._list("projects", tenant)
                                 if row.get("planning_plan_id") == planning_plan_id), None)
                if existing:
                    return self._envelope(op, item=existing, idempotent_replay=True)
            if body.get("budget") is not None:
                self._number(body["budget"], "budget", minimum=0)
            if body.get("status", "planned") not in {"planned", "active", "on_hold", "completed", "cancelled", "closed"}:
                raise HTTPException(422, "Unsupported project status")
            self._validate_dates(body, "start_date", "deadline")
            row = self._new("projects", tenant, body, now,
                foreign={"status": body.get("status", "planned"), "percent_complete": 0})
            return self._envelope(op, item=row)
        row = self._get("projects", tenant, rid or body.get("id"), "Project")
        if op.startswith("projects.benefits."):
            return self._benefits_op(op, tenant, row, body, now)
        if op.startswith("projects.benefit_measurements."):
            return self._measurements_op(op, tenant, row, body, now, actor)
        if op == "projects.roi.read":
            return self._roi_data(tenant, row)
        if op == "projects.read":
            return self._envelope(op, item=row)
        if op == "projects.update":
            self._only_fields(body, {"name", "customer_id", "sales_order_id", "type", "description",
                "priority", "start_date", "deadline", "budget", "status"}, "project")
            self._string_fields(body, {"name", "customer_id", "sales_order_id", "type", "description", "priority", "status"}, "project")
            if row["status"] in {"closed", "cancelled"}:
                raise HTTPException(409, "Closed or cancelled projects cannot be edited")
            if "budget" in body and body["budget"] is not None:
                self._number(body["budget"], "budget", minimum=0)
            if "status" in body and body["status"] not in {"planned", "active", "on_hold", "completed", "cancelled", "closed"}:
                raise HTTPException(422, "Unsupported project status")
            if body.get("status") == "closed" and row.get("status") != "completed":
                raise HTTPException(409, "Only completed projects can be closed")
            self._validate_dates({**{k: row.get(k) for k in ("start_date", "deadline")}, **body}, "start_date", "deadline")
            row.update(body, updated_at=now)
        elif op == "projects.archive":
            row["archived"] = True
        elif op == "projects.status.update":
            status = body.get("status")
            if status not in {"planned", "active", "on_hold", "completed", "cancelled", "closed"}:
                raise HTTPException(422, "Unsupported project status")
            if status == "closed" and row.get("status") != "completed":
                raise HTTPException(409, "Only completed projects can be closed")
            row.update(status=status, updated_at=now)
        elif op == "projects.manager.update":
            if not body.get("manager_employee_id"):
                raise HTTPException(422, "manager_employee_id is required")
            row.update(manager_employee_id=body["manager_employee_id"], updated_at=now)
        elif op == "projects.close":
            if row.get("status") != "completed":
                raise HTTPException(409, "Only completed projects can be closed")
            row.update(status="closed", closed_at=now, updated_at=now)
        elif op == "projects.completion.create":
            row.update({"completion": body, "completed_at": body.get("completed_at", now),
                        "status": "completed", "updated_at": now})
        elif op.startswith("projects.") and op.split(".")[1] in {"documents", "materials", "cost_entries"}:
            kind, action = op.split(".")[1:]
            table = {"documents": "documents", "materials": "materials", "cost_entries": "cost_entries"}[kind]
            if action == "list":
                return self._envelope(op, items=self._list(table, tenant, {"project_id": row["id"]}))
            if action == "create":
                if kind == "materials" and (not body.get("product_id") or not body.get("quantity")):
                    raise HTTPException(422, "product_id and positive quantity are required")
                if kind == "materials":
                    self._string_fields(body, {"product_id", "unit", "notes", "source_record_id", "source_module"}, "material", required={"product_id"})
                if kind == "materials":
                    self._number(body["quantity"], "quantity", minimum=0.0000001)
                if kind == "cost_entries" and body.get("amount") is not None:
                    self._number(body["amount"], "amount", minimum=0)
                linked = self._new(table, tenant, body, now, foreign={"project_id": row["id"]})
                return self._envelope(op, item=linked)
        else:
            raise HTTPException(404, "Unknown project operation")
        return self._envelope(op, item=row)
