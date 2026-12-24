"""Existing requirements repository implementation."""
from __future__ import annotations
from fastapi import HTTPException
import copy
from uuid import uuid4


class RequirementsRepositoryMixin:
    def _requirements(self, op, tenant, rid, body, now):
        if op == "planning.requirements.list":
            plan = self._get(self.plans, tenant, rid, "Planning record")
            rows = [copy.deepcopy(r) for (t, _), r in self.requirements.items() if t == tenant and r["plan_id"] == plan["id"] and not r["archived"]]
            return self._envelope(op, items=rows, count=len(rows))
        if op == "planning.requirements.create":
            plan_id = body.get("plan_id")
            plan = self._get(self.plans, tenant, plan_id, "Planning record")
            if plan["status"] in {"completed", "cancelled"}: raise HTTPException(409, "Cannot add requirements to a closed plan")
            if plan["workflow_type"] != "new_project" and plan["customization"] is None: raise HTTPException(409, "Save the customization report before creating requirements")
            if (tenant, plan["id"]) in self.schedules: raise HTTPException(409, "Requirements are locked after scheduling; revise the plan through an approved replan")
            self._only(body, {"plan_id", "discipline", "title", "description", "acceptance_criteria",
                              "priority", "source_customization_id", "notes"}, "requirement")
            discipline = body.get("discipline")
            if discipline not in {"software", "hardware"}: raise HTTPException(422, "discipline must be software or hardware")
            source_id = body.get("source_customization_id")
            if source_id and not any(item["id"] == source_id for item in plan["customization"][discipline]):
                raise HTTPException(422, "source_customization_id must reference a customization in the same plan and discipline")
            row = {"id": str(uuid4()), "tenant_id": tenant, "plan_id": plan_id, "discipline": discipline,
                "title": self._text(body, "title", required=True, max_len=200),
                "description": self._optional_text(body, "description", 4000),
                "acceptance_criteria": self._string_list(body.get("acceptance_criteria", []), "acceptance_criteria"),
                "priority": body.get("priority", "normal"), "source_customization_id": body.get("source_customization_id"),
                "notes": self._optional_text(body, "notes", 2000), "status": "draft", "archived": False,
                "created_at": now, "updated_at": now}
            self.requirements[(tenant, row["id"])] = row
            return self._envelope(op, item=row)
        row = self._get(self.requirements, tenant, rid, "Requirement")
        if op == "planning.requirements.read": return self._envelope(op, item=row)
        if op == "planning.requirements.archive":
            plan = self._get(self.plans, tenant, row["plan_id"], "Planning record")
            if plan["status"] in {"completed", "cancelled"}: raise HTTPException(409, "Cannot archive a requirement on a closed plan")
            if row["status"] in {"approved", "implemented", "verified"} and (tenant, plan["id"]) in self.schedules:
                raise HTTPException(409, "A committed requirement cannot be archived from a scheduled plan")
            row["archived"] = True; row["updated_at"] = now
            return self._envelope(op, item=row)
        if op == "planning.requirements.update":
            self._only(body, {"title", "description", "acceptance_criteria", "priority", "status", "notes"}, "requirement")
            if row["status"] in {"verified", "rejected"} and set(body) - {"notes"}:
                raise HTTPException(409, "A verified or rejected requirement is immutable")
            if "title" in body: row["title"] = self._text(body, "title", required=True, max_len=200)
            if "description" in body: row["description"] = self._optional_text(body, "description", 4000)
            if "acceptance_criteria" in body: row["acceptance_criteria"] = self._string_list(body["acceptance_criteria"], "acceptance_criteria")
            if "priority" in body:
                if body["priority"] not in {"low", "normal", "high", "urgent"}: raise HTTPException(422, "Invalid priority")
                row["priority"] = body["priority"]
            if "status" in body:
                status = body["status"]
                if status not in {"draft", "approved", "rejected", "implemented", "verified"}: raise HTTPException(422, "Invalid requirement status")
                allowed_transitions = {"draft": {"approved", "rejected"}, "approved": {"rejected", "implemented", "verified"},
                    "rejected": {"draft"}, "implemented": {"verified"}}
                if status != row["status"] and status not in allowed_transitions.get(row["status"], set()):
                    raise HTTPException(409, f"Requirement cannot transition from {row['status']} to {status}")
                if status == "rejected" and (tenant, row["plan_id"]) in self.schedules:
                    raise HTTPException(409, "An approved requirement cannot be rejected after a schedule is committed")
                if status in {"implemented", "verified"}:
                    work = [w for (t, _), w in self.work_items.items() if t == tenant and w["plan_id"] == row["plan_id"] and row["id"] in w["requirement_ids"] and not w["archived"]]
                    if not work or any(w["status"] != "completed" for w in work): raise HTTPException(409, "Linked work items must be completed before implementation verification")
                row["status"] = status
            if "notes" in body: row["notes"] = self._optional_text(body, "notes", 2000)
            row["updated_at"] = now
            return self._envelope(op, item=row)
        raise HTTPException(404, "Unknown requirement operation")
