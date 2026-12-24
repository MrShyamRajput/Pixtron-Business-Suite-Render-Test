"""Existing progress repository implementation."""
from __future__ import annotations
from fastapi import HTTPException
from datetime import date


class ProgressRepositoryMixin:
    def _progress(self, op, tenant, rid, body, now):
        if op.startswith("milestones.") and op == "milestones.update":
            row = self._get("milestones", tenant, rid, "Milestone")
            self._only_fields(body, {"name", "description", "due_date", "status", "completed_at"}, "milestone")
            if body.get("due_date") is not None:
                self._validate_dates({"due_date": body["due_date"]}, "due_date", "due_date")
            row.update(body, updated_at=now)
            return self._envelope(op, item=row)
        project_id = rid if op.startswith("milestones.") or op.startswith("progress.") else None
        if op.startswith("milestones."):
            self._get("projects", tenant, project_id, "Project")
            if op == "milestones.list":
                return self._envelope(op, items=self._list("milestones", tenant, {"project_id": project_id}))
            if op == "milestones.create":
                self._only_fields(body, {"project_id", "name", "description", "due_date", "status", "target_date"}, "milestone")
                self._string_fields(body, {"name", "description", "status"}, "milestone", required={"name"})
                if body.get("due_date") is not None:
                    self._validate_dates({"due_date": body["due_date"]}, "due_date", "due_date")
                return self._envelope(op, item=self._new("milestones", tenant, body, now, foreign={"project_id": project_id}))
        project = self._get("projects", tenant, rid, "Project")
        if op == "progress.create":
            self._only_fields(body, {"project_id", "percent_complete", "note", "recorded_at"}, "progress update")
            value = body.get("percent_complete")
            if value is None:
                raise HTTPException(422, "percent_complete must be between 0 and 100")
            value = self._number(value, "percent_complete", minimum=0, maximum=100)
            update = self._new("progress", tenant, body, now, foreign={"project_id": project["id"]})
            project["percent_complete"] = value
            return self._envelope(op, item=update)
        if op == "progress.read":
            updates = self._list("progress", tenant, {"project_id": project["id"]})
            milestones = self._list("milestones", tenant, {"project_id": project["id"]})
            tasks = self._list("tasks", tenant, {"project_id": project["id"]})
            members = self._teams.get((tenant, project["id"]), {})
            today = date.today()
            overdue = [t for t in tasks if t.get("deadline") and t.get("status") not in {"done", "completed", "cancelled"}
                       and date.fromisoformat(str(t["deadline"])[:10]) < today]
            employee_progress = []
            team_members: dict[str, set[str]] = {}
            for employee_id, member in members.items():
                assigned = [task for task in tasks if employee_id in task.get("assignees", [])]
                completed = sum(1 for task in assigned if task.get("status") in {"done", "completed"})
                employee_progress.append({"employee_id": employee_id, "assigned_tasks": len(assigned),
                    "completed_tasks": completed, "percent_complete": round(completed * 100 / len(assigned), 2) if assigned else 0})
                team_id = member.get("team_id")
                if team_id:
                    team_members.setdefault(team_id, set()).add(employee_id)
            team_progress = []
            for team_id, employee_ids in team_members.items():
                team_tasks = [task for task in tasks if employee_ids.intersection(task.get("assignees", []))]
                team_completed = sum(1 for task in team_tasks if task.get("status") in {"done", "completed"})
                team_progress.append({"team_id": team_id, "employee_ids": sorted(employee_ids),
                    "assigned_tasks": len(team_tasks), "completed_tasks": team_completed,
                    "percent_complete": round(team_completed * 100 / len(team_tasks), 2) if team_tasks else 0})
            return self._envelope(op, item={"project_id": project["id"],
                "percent_complete": project.get("percent_complete", 0), "updates": updates,
                "milestones_total": len(milestones),
                "milestones_completed": sum(1 for m in milestones if m.get("status") == "completed"),
                "tasks_total": len(tasks),
                "tasks_completed": sum(1 for t in tasks if t.get("status") in {"done", "completed"}),
                "overdue_tasks": overdue,
                "employee_progress": employee_progress, "team_progress": team_progress,
                "working_hours": sum(float(log.get("hours", 0)) for log in self._list("work_logs", tenant, {"project_id": project["id"]}))})
        if op == "progress.history.list":
            return self._envelope(op, items=self._list("progress", tenant, {"project_id": project["id"]}))
        if op == "progress.timeline.read":
            return self._envelope(op, items=sorted(
                self._list("milestones", tenant, {"project_id": project["id"]}) +
                self._list("tasks", tenant, {"project_id": project["id"]}) +
                self._list("progress", tenant, {"project_id": project["id"]}),
                key=lambda row: row.get("created_at", "")))
        raise HTTPException(404, "Unknown progress operation")
