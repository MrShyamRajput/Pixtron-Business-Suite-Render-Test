"""Existing schedule repository implementation."""
from __future__ import annotations
from fastapi import HTTPException
import copy
from datetime import date
from datetime import timedelta


class ScheduleRepositoryMixin:
    def _schedule(self, op, tenant, plan_id, body, now):
        plan = self._get(self.plans, tenant, plan_id, "Planning record")
        key = (tenant, plan["id"])
        if op == "planning.schedule.read":
            schedule = self.schedules.get(key)
            if not schedule: raise HTTPException(404, "Schedule not found")
            return self._envelope(op, item=self._schedule_view(tenant, plan, schedule))
        if plan["status"] in {"completed", "cancelled"}: raise HTTPException(409, "Closed plans cannot be rescheduled")
        self._only(body, {"plan_id", "start_date", "deadline", "working_days", "software_daily_capacity_hours",
            "hardware_daily_capacity_hours", "daily_capacity_hours", "timezone", "notes"}, "schedule")
        if plan["workflow_type"] != "new_project" and plan["customization"] is None: raise HTTPException(409, "Save the software/hardware customization report before scheduling")
        pending = [r for (t, _), r in self.requirements.items() if t == tenant and r["plan_id"] == plan["id"] and not r["archived"] and r["status"] != "approved"]
        if pending: raise HTTPException(409, "Approve or remove every draft/rejected requirement before scheduling")
        if plan["workflow_type"] == "new_project" and not any(t == tenant and r["plan_id"] == plan["id"] and not r["archived"] for (t, _), r in self.requirements.items()):
            raise HTTPException(409, "Create at least one project requirement before scheduling")
        try:
            start = date.fromisoformat(self._text(body, "start_date", required=True, max_len=10))
            deadline = date.fromisoformat(self._text(body, "deadline", required=True, max_len=10))
        except ValueError as exc: raise HTTPException(422, "start_date and deadline must use YYYY-MM-DD") from exc
        if deadline < start: raise HTTPException(422, "deadline cannot be earlier than start_date")
        if (deadline - start).days > 1095: raise HTTPException(422, "A planning schedule cannot exceed three years")
        working_days = body.get("working_days", [0, 1, 2, 3, 4])
        if not isinstance(working_days, list) or not working_days or any(not isinstance(d, int) or isinstance(d, bool) or d not in range(7) for d in working_days) or len(set(working_days)) != len(working_days):
            raise HTTPException(422, "working_days must be a non-empty unique list of ISO weekdays 0-6")
        base_capacity = body.get("daily_capacity_hours", 8)
        capacities = {"software_daily_capacity_hours": body.get("software_daily_capacity_hours", base_capacity),
                      "hardware_daily_capacity_hours": body.get("hardware_daily_capacity_hours", base_capacity)}
        for label, value in capacities.items():
            if not isinstance(value, (int, float)) or isinstance(value, bool) or value <= 0 or value > 24:
                raise HTTPException(422, f"{label} must be greater than 0 and at most 24")
        self._validate_dates_have_capacity(tenant, plan["id"], start, deadline, working_days, capacities)
        schedule = {"plan_id": plan["id"], "start_date": start.isoformat(), "deadline": deadline.isoformat(),
            "working_days": working_days, **capacities, "timezone": body.get("timezone", "UTC"),
            "notes": self._optional_text(body, "notes", 2000), "updated_at": now}
        self.schedules[key] = schedule
        if plan["status"] in {"customization", "requirements", "planned"}: plan["status"] = "planned"
        plan["updated_at"] = now
        return self._envelope(op, item=self._schedule_view(tenant, plan, schedule))

    def _schedule_view(self, tenant, plan, schedule):
        start, deadline = date.fromisoformat(schedule["start_date"]), date.fromisoformat(schedule["deadline"])
        work = [copy.deepcopy(w) for (t, _), w in self.work_items.items() if t == tenant and w["plan_id"] == plan["id"] and not w["archived"]]
        weeks, cursor, week_no = [], start, 1
        while cursor <= deadline:
            end = min(cursor + timedelta(days=6), deadline)
            days = []
            day = cursor
            while day <= end:
                rows = [w for w in work if w["scheduled_date"] == day.isoformat()]
                days.append({"date": day.isoformat(), "weekday": day.weekday(), "is_working_day": day.weekday() in schedule["working_days"],
                    "software_work_items": [w for w in rows if w["discipline"] == "software"],
                    "hardware_work_items": [w for w in rows if w["discipline"] == "hardware"]})
                day += timedelta(days=1)
            weeks.append({"week_number": week_no, "start_date": cursor.isoformat(), "end_date": end.isoformat(), "days": days})
            cursor = end + timedelta(days=1); week_no += 1
        return {**copy.deepcopy(schedule), "weeks": weeks, "plan_status": plan["status"]}
