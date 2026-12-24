"""Existing department report repository implementation."""
from __future__ import annotations
from typing import Any
from fastapi import HTTPException
from datetime import date


class DepartmentReportRepositoryMixin:
    def _department_report(self, tenant: str, *, query: dict[str, str]) -> dict[str, Any]:
        """Build Projects-owned report data without crossing into other modules."""
        supported = ["date_from", "date_to", "employee_id", "project_id"]
        unsupported = sorted(set(query) - set(supported))
        if unsupported:
            return {"operation": "projects.department_report.read", "status": "unsupported_filters",
                "summary": {}, "charts": [], "rows": [], "supported_filters": supported,
                "filters_applied": {}, "unsupported_filters": unsupported,
                "message": "Projects does not own data for one or more requested filters."}

        try:
            for key in ("date_from", "date_to"):
                if key in query and (len(query[key]) != 10 or date.fromisoformat(query[key]).isoformat() != query[key]):
                    raise ValueError
        except ValueError as exc:
            raise HTTPException(422, "Project report dates must use YYYY-MM-DD format") from exc
        if query.get("date_from") and query.get("date_to") and query["date_from"] > query["date_to"]:
            raise HTTPException(422, "date_from must not be later than date_to")
        if any(not value.strip() for value in query.values()):
            raise HTTPException(422, "Project report filter values cannot be empty")

        rows = self._list("projects", tenant)
        if query.get("project_id"):
            rows = [row for row in rows if row.get("id") == query["project_id"]]
        if query.get("date_from"):
            rows = [row for row in rows if str(row.get("created_at", ""))[:10] >= query["date_from"]]
        if query.get("date_to"):
            rows = [row for row in rows if str(row.get("created_at", ""))[:10] <= query["date_to"]]
        employee_id = query.get("employee_id")
        if employee_id:
            filtered = []
            for project in rows:
                project_id = project["id"]
                task_match = any(task.get("employee_id") == employee_id or employee_id in task.get("assignees", [])
                    for task in self._list("tasks", tenant, {"project_id": project_id}))
                team_match = employee_id in self._teams.get((tenant, project_id), {})
                if project.get("manager_employee_id") == employee_id or task_match or team_match:
                    filtered.append(project)
            rows = filtered

        statuses = ("planned", "active", "on_hold", "completed", "cancelled", "closed")
        status_counts = {status: 0 for status in statuses}
        task_total = task_completed = milestone_total = milestone_completed = 0
        report_rows = []
        for project in rows:
            project_id = project["id"]
            tasks = self._list("tasks", tenant, {"project_id": project_id})
            milestones = self._list("milestones", tenant, {"project_id": project_id})
            status = project.get("status", "planned")
            status_counts[status] = status_counts.get(status, 0) + 1
            completed_tasks = sum(task.get("status") in {"done", "completed"} for task in tasks)
            completed_milestones = sum(milestone.get("status") == "completed" for milestone in milestones)
            task_total += len(tasks)
            task_completed += completed_tasks
            milestone_total += len(milestones)
            milestone_completed += completed_milestones
            report_rows.append({"project_id": project_id, "project_name": project.get("name"),
                "status": status, "percent_complete": project.get("percent_complete", 0),
                "manager_employee_id": project.get("manager_employee_id"),
                "task_count": len(tasks), "completed_task_count": completed_tasks,
                "milestone_count": len(milestones), "completed_milestone_count": completed_milestones,
                "created_at": project.get("created_at")})

        chart_labels = [key for key, value in status_counts.items() if value]
        chart_values = [status_counts[key] for key in chart_labels]
        if not chart_labels:
            chart_labels, chart_values = ["No projects"], [0]
        filters_applied = {key: value for key, value in query.items() if key in supported}
        return {"operation": "projects.department_report.read", "status": "available",
            "summary": {"project_count": len(rows), "project_status_counts": status_counts,
                "task_count": task_total, "completed_task_count": task_completed,
                "milestone_count": milestone_total, "completed_milestone_count": milestone_completed,
                "average_project_completion": round(sum(float(row.get("percent_complete", 0) or 0)
                    for row in rows) / len(rows), 2) if rows else 0},
            "charts": [{"title": "Projects by status", "type": "bar", "labels": chart_labels,
                "series": [{"name": "Projects", "values": chart_values}]}],
            "rows": report_rows, "supported_filters": supported,
            "filters_applied": filters_applied, "source_module": "projects"}
