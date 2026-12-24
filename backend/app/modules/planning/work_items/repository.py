"""Existing work items repository implementation."""
from __future__ import annotations
from fastapi import HTTPException
import copy
from datetime import date
from uuid import uuid4


class WorkItemsRepositoryMixin:
    def _work_items(self, op, tenant, rid, body, query, now, actor):
        if op == "planning.work_items.list":
            plan = self._get(self.plans, tenant, rid, "Planning record")
            rows = [copy.deepcopy(w) for (t, _), w in self.work_items.items() if t == tenant and w["plan_id"] == plan["id"] and not w["archived"]
                    and (not query.get("discipline") or w["discipline"] == query["discipline"])
                    and (not query.get("scheduled_date") or w["scheduled_date"] == query["scheduled_date"])]
            rows.sort(key=lambda r: (r["scheduled_date"], r["discipline"], r["created_at"]))
            return self._envelope(op, items=rows, count=len(rows))
        if op == "planning.work_items.create":
            plan = self._get(self.plans, tenant, body.get("plan_id"), "Planning record")
            if plan["status"] in {"completed", "cancelled"}: raise HTTPException(409, "Cannot add work to a closed plan")
            schedule = self.schedules.get((tenant, plan["id"]))
            if not schedule: raise HTTPException(409, "Create the plan schedule before adding daily work")
            self._only(body, {"plan_id", "discipline", "title", "description", "scheduled_date", "estimated_hours",
                "requirement_ids", "assignee_ids", "depends_on", "acceptance_criteria", "notes"}, "work item")
            discipline = body.get("discipline")
            if discipline not in {"software", "hardware"}: raise HTTPException(422, "discipline must be software or hardware")
            try: scheduled = date.fromisoformat(self._text(body, "scheduled_date", required=True, max_len=10))
            except ValueError as exc: raise HTTPException(422, "scheduled_date must use YYYY-MM-DD") from exc
            self._check_scheduled_day(schedule, scheduled)
            hours = self._positive_hours(body.get("estimated_hours"), "estimated_hours")
            req_ids = self._unique_text_ids(body.get("requirement_ids", []), "requirement_ids")
            for req_id in req_ids:
                req = self._get(self.requirements, tenant, req_id, "Requirement")
                if req["plan_id"] != plan["id"] or req["discipline"] != discipline: raise HTTPException(422, "Work item requirements must belong to the same plan and discipline")
                if req["status"] != "approved": raise HTTPException(409, "Only approved requirements can be scheduled")
            assignees = self._unique_text_ids(body.get("assignee_ids", []), "assignee_ids")
            dependencies = self._unique_text_ids(body.get("depends_on", []), "depends_on")
            for dep_id in dependencies:
                dep = self._get(self.work_items, tenant, dep_id, "Dependency work item")
                if dep["plan_id"] != plan["id"]: raise HTTPException(422, "Dependencies must belong to the same plan")
                if dep["scheduled_date"] > scheduled.isoformat(): raise HTTPException(422, "A work item cannot be scheduled before its dependency")
            self._check_capacity(tenant, plan["id"], discipline, scheduled.isoformat(), hours, schedule)
            row = {"id": str(uuid4()), "tenant_id": tenant, "plan_id": plan["id"], "discipline": discipline,
                "title": self._text(body, "title", required=True, max_len=200), "description": self._optional_text(body, "description", 4000),
                "scheduled_date": scheduled.isoformat(), "estimated_hours": hours, "actual_hours": None,
                "requirement_ids": req_ids, "assignee_ids": assignees, "depends_on": dependencies,
                "acceptance_criteria": self._string_list(body.get("acceptance_criteria", []), "acceptance_criteria"),
                "notes": self._optional_text(body, "notes", 2000), "status": "planned", "completion_note": None,
                "blocked_reason": None, "created_by": actor.subject_id, "created_at": now, "updated_at": now, "archived": False}
            self.work_items[(tenant, row["id"])] = row
            return self._envelope(op, item=row)
        row = self._get(self.work_items, tenant, rid, "Work item")
        if op == "planning.work_items.read": return self._envelope(op, item=row)
        if op == "planning.work_items.update":
            plan = self._get(self.plans, tenant, row["plan_id"], "Planning record")
            if plan["status"] in {"completed", "cancelled"}: raise HTTPException(409, "Closed plan work cannot be changed")
            self._only(body, {"title", "description", "scheduled_date", "estimated_hours", "actual_hours",
                "assignee_ids", "depends_on", "status", "completion_note", "blocked_reason", "notes"}, "work item")
            changes = dict(body)
            new_date = row["scheduled_date"]
            if "scheduled_date" in changes:
                schedule = self.schedules[(tenant, row["plan_id"])]
                try: day = date.fromisoformat(self._text(changes, "scheduled_date", required=True, max_len=10))
                except ValueError as exc: raise HTTPException(422, "scheduled_date must use YYYY-MM-DD") from exc
                self._check_scheduled_day(schedule, day); new_date = day.isoformat()
            new_hours = self._positive_hours(changes["estimated_hours"], "estimated_hours") if "estimated_hours" in changes else row["estimated_hours"]
            if "scheduled_date" in changes or "estimated_hours" in changes:
                self._check_capacity(tenant, row["plan_id"], row["discipline"], new_date, new_hours,
                    self.schedules[(tenant, row["plan_id"])], exclude_id=row["id"])
            if "assignee_ids" in changes: changes["assignee_ids"] = self._unique_text_ids(changes["assignee_ids"], "assignee_ids")
            if "depends_on" in changes:
                changes["depends_on"] = self._unique_text_ids(changes["depends_on"], "depends_on")
                self._validate_dependencies(tenant, row, changes["depends_on"], new_date)
            if "status" in changes:
                status = changes["status"]
                if status not in {"planned", "in_progress", "blocked", "completed", "cancelled"}: raise HTTPException(422, "Invalid work item status")
                if status == "in_progress":
                    deps = [self._get(self.work_items, tenant, dep, "Dependency") for dep in row["depends_on"]]
                    if any(dep["status"] != "completed" for dep in deps): raise HTTPException(409, "Complete all predecessor work before starting this item")
                if status == "blocked" and not (changes.get("blocked_reason") or row.get("blocked_reason")): raise HTTPException(422, "blocked_reason is required when blocking work")
                if status == "completed":
                    actual = changes.get("actual_hours", row.get("actual_hours"))
                    if actual is None: raise HTTPException(422, "actual_hours is required to complete work")
                    self._positive_hours(actual, "actual_hours", allow_zero=True)
                    if not (changes.get("completion_note") or row.get("completion_note")): raise HTTPException(422, "completion_note is required to complete work")
                    deps = [self._get(self.work_items, tenant, dep, "Dependency") for dep in row["depends_on"]]
                    if any(dep["status"] != "completed" for dep in deps): raise HTTPException(409, "Complete all predecessor work before completing this item")
            if "actual_hours" in changes and changes["actual_hours"] is not None: changes["actual_hours"] = self._positive_hours(changes["actual_hours"], "actual_hours", allow_zero=True)
            for key in ("title", "description", "completion_note", "blocked_reason", "notes"):
                if key in changes:
                    limit = 200 if key == "title" else 4000
                    changes[key] = self._text(changes, key, required=key == "title", max_len=limit) if key == "title" else self._optional_text(changes, key, limit)
            row.update(changes); row["updated_at"] = now
            active = [w for (t, _), w in self.work_items.items() if t == tenant and w["plan_id"] == row["plan_id"] and not w["archived"]]
            if any(w["status"] == "blocked" for w in active): plan["status"] = "blocked"
            elif any(w["status"] == "in_progress" for w in active): plan["status"] = "in_progress"
            elif plan["status"] == "blocked": plan["status"] = "planned"
            plan["updated_at"] = now
            return self._envelope(op, item=row)
        raise HTTPException(404, "Unknown work item operation")

    def _validate_dependencies(self, tenant, item, dependency_ids, scheduled_date):
        graph = {wid: list(row["depends_on"]) for (t, wid), row in self.work_items.items() if t == tenant and not row["archived"]}
        graph[item["id"]] = dependency_ids
        for dep_id in dependency_ids:
            dep = self._get(self.work_items, tenant, dep_id, "Dependency work item")
            if dep["plan_id"] != item["plan_id"]: raise HTTPException(422, "Dependencies must belong to the same plan")
            if dep["scheduled_date"] > scheduled_date: raise HTTPException(422, "A work item cannot be scheduled before its dependency")
        visiting, visited = set(), set()
        def visit(node):
            if node in visiting: raise HTTPException(422, "Work item dependencies cannot contain a cycle")
            if node in visited: return
            visiting.add(node)
            for dep in graph.get(node, []): visit(dep)
            visiting.remove(node); visited.add(node)
        visit(item["id"])

    def _check_capacity(self, tenant, plan_id, discipline, day, hours, schedule, exclude_id=None):
        field = f"{discipline}_daily_capacity_hours"
        existing = sum(float(row["estimated_hours"]) for (t, wid), row in self.work_items.items()
            if t == tenant and wid != exclude_id and row["plan_id"] == plan_id and row["discipline"] == discipline
            and row["scheduled_date"] == day and not row["archived"] and row["status"] != "cancelled")
        if existing + float(hours) > schedule[field] + 1e-9:
            raise HTTPException(409, f"{discipline.title()} daily capacity exceeded for {day}")

    def _validate_dates_have_capacity(self, tenant, plan_id, start, deadline, working_days, capacities):
        for (t, _), row in self.work_items.items():
            if t != tenant or row["plan_id"] != plan_id or row["archived"]: continue
            day = date.fromisoformat(row["scheduled_date"])
            if day < start or day > deadline or day.weekday() not in working_days:
                raise HTTPException(409, "Updated schedule would exclude an existing work item date")
        for discipline in ("software", "hardware"):
            by_day: dict[str, float] = {}
            for (t, _), row in self.work_items.items():
                if t == tenant and row["plan_id"] == plan_id and row["discipline"] == discipline and not row["archived"] and row["status"] != "cancelled":
                    by_day[row["scheduled_date"]] = by_day.get(row["scheduled_date"], 0) + float(row["estimated_hours"])
            if any(hours > capacities[f"{discipline}_daily_capacity_hours"] for hours in by_day.values()):
                raise HTTPException(409, f"Updated schedule is below existing {discipline} daily planned hours")

    @staticmethod
    def _check_scheduled_day(schedule, day):
        start, deadline = date.fromisoformat(schedule["start_date"]), date.fromisoformat(schedule["deadline"])
        if day < start or day > deadline: raise HTTPException(422, "scheduled_date must be within the plan start and deadline")
        if day.weekday() not in schedule["working_days"]: raise HTTPException(422, "scheduled_date must be a configured working day")

    @staticmethod
    def _positive_hours(value, label, allow_zero=False):
        if not isinstance(value, (int, float)) or isinstance(value, bool) or value > 24 * 366 or value < (0 if allow_zero else 0.01):
            raise HTTPException(422, f"{label} must be {'non-negative' if allow_zero else 'positive'} and no greater than 8784")
        return float(value)
