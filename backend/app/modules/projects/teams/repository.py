"""Existing teams repository implementation."""
from __future__ import annotations
from fastapi import HTTPException
import copy


class TeamsRepositoryMixin:
    def _teams_op(self, op, tenant, rid, body):
        if op == "teams.employee_projects.list":
            employee = rid
            projects = []
            for (t, project_id), members in self._teams.items():
                if t == tenant and employee in members:
                    project = self._table("projects").get((tenant, project_id))
                    if project and not project.get("archived"):
                        projects.append(copy.deepcopy(project))
            return self._envelope(op, items=projects)
        project = self._get("projects", tenant, rid, "Project")
        key = (tenant, project["id"])
        members = self._teams.setdefault(key, {})
        if op == "teams.list":
            return self._envelope(op, items=list(members.values()))
        if op == "teams.assign":
            ids = body.get("employee_ids") or ([body["employee_id"]] if body.get("employee_id") else [])
            if not isinstance(ids, list) or not ids or any(not isinstance(value, str) or not value.strip() for value in ids):
                raise HTTPException(422, "employee_id or employee_ids is required")
            responsibilities = body.get("responsibilities", {})
            assignments = body.get("team_assignments", {})
            if not isinstance(responsibilities, dict) or not isinstance(assignments, dict):
                raise HTTPException(422, "responsibilities and team_assignments must be objects")
            for employee_id in ids:
                current = members.get(employee_id, {"employee_id": employee_id, "responsibility": None, "role": None})
                responsibility = responsibilities.get(employee_id, current.get("responsibility"))
                assignment = assignments.get(employee_id, {})
                if not isinstance(assignment, dict):
                    raise HTTPException(422, "Each team assignment must be an object")
                if responsibility is not None and not isinstance(responsibility, str):
                    raise HTTPException(422, "responsibility must be a string")
                current["responsibility"] = responsibility
                current["team_id"] = assignment.get("team_id", body.get("team_id", current.get("team_id")))
                if body.get("role"):
                    current["role"] = body["role"]
                members[employee_id] = current
            return self._envelope(op, items=list(members.values()))
        employee = body.get("employee_id") or body.get("employee_id_path")
        if op == "teams.member.remove":
            employee = body.get("employee_id")
            if employee not in members:
                raise HTTPException(404, "Project team member not found")
            del members[employee]
            return self._envelope(op, removed=True)
        if op == "teams.member.role.update":
            employee = body.get("employee_id")
            if employee not in members:
                raise HTTPException(404, "Project team member not found")
            if not isinstance(body.get("role"), str) or not body["role"].strip():
                raise HTTPException(422, "role is required")
            if body.get("responsibility") is not None and not isinstance(body["responsibility"], str):
                raise HTTPException(422, "responsibility must be a string")
            members[employee].update(role=body.get("role"), responsibility=body.get("responsibility", members[employee].get("responsibility")))
            return self._envelope(op, item=members[employee])
        if op == "teams.lead.update":
            employee = body.get("employee_id") or body.get("team_lead_employee_id")
            if employee not in members:
                raise HTTPException(404, "Team lead must be assigned to the project")
            for member in members.values():
                member["is_team_lead"] = member["employee_id"] == employee
            return self._envelope(op, item=members[employee])
        if op == "teams.allocation.read":
            return self._envelope(op, items=[{**member, "assigned_task_count": sum(
                1 for task in self._list("tasks", tenant, {"project_id": project["id"]})
                if member["employee_id"] in task.get("assignees", [])),
                "logged_hours": sum(float(log.get("hours", 0)) for log in self._list("work_logs", tenant, {"project_id": project["id"], "employee_id": member["employee_id"]})),
                "availability": None} for member in members.values()], availability_source="HR integration not configured")
        raise HTTPException(404, "Unknown team operation")
