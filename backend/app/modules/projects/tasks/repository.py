"""Existing tasks repository implementation."""
from __future__ import annotations
from fastapi import HTTPException


class TasksRepositoryMixin:
    def _tasks(self, op, tenant, rid, body, now):
        if op in {"tasks.list", "tasks.create"}:
            project_id = rid
            self._get("projects", tenant, project_id, "Project")
            if op == "tasks.list":
                return self._envelope(op, items=self._list("tasks", tenant, {"project_id": project_id}))
            self._only_fields(body, {"project_id", "title", "description", "parent_task_id", "priority",
                "deadline", "status", "team_id", "employee_id"}, "task")
            self._string_fields(body, {"title", "description", "parent_task_id", "priority", "status", "team_id", "employee_id"}, "task", required={"title"})
            if body.get("status", "todo") not in {"todo", "in_progress", "blocked", "done", "completed", "cancelled"}:
                raise HTTPException(422, "Unsupported task status")
            if body.get("deadline") is not None:
                self._validate_dates({"deadline": body["deadline"]}, "deadline", "deadline")
            parent_id = body.get("parent_task_id")
            if parent_id:
                parent = self._get("tasks", tenant, parent_id, "Parent task")
                if parent["project_id"] != project_id:
                    raise HTTPException(422, "Subtask parent must belong to the same project")
            row = self._new("tasks", tenant, body, now,
                foreign={"project_id": project_id, "status": body.get("status", "todo"), "assignees": []})
            return self._envelope(op, item=row)
        row = self._get("tasks", tenant, rid or body.get("id"), "Task")
        if op == "tasks.read":
            return self._envelope(op, item=row)
        if op == "tasks.update":
            self._only_fields(body, {"title", "description", "parent_task_id", "priority", "deadline", "team_id", "employee_id"}, "task")
            self._string_fields(body, {"title", "description", "parent_task_id", "priority", "team_id", "employee_id"}, "task")
            if "parent_task_id" in body and body["parent_task_id"]:
                parent = self._get("tasks", tenant, body["parent_task_id"], "Parent task")
                if parent["project_id"] != row["project_id"] or parent["id"] == row["id"]:
                    raise HTTPException(422, "Subtask parent must be another task in the same project")
            if body.get("deadline") is not None:
                self._validate_dates({"deadline": body["deadline"]}, "deadline", "deadline")
            row.update(body, updated_at=now)
        elif op == "tasks.archive":
            row["archived"] = True
        elif op in {"tasks.status.update", "tasks.priority.update"}:
            key = "status" if op.endswith("status.update") else "priority"
            if not body.get(key):
                raise HTTPException(422, f"{key} is required")
            allowed = ({"todo", "in_progress", "blocked", "done", "completed", "cancelled"}
                       if key == "status" else {"low", "medium", "high", "urgent"})
            if body[key] not in allowed:
                raise HTTPException(422, f"Unsupported task {key}")
            row.update({key: body[key], "updated_at": now})
        elif op == "tasks.dependencies.create":
            dependency_id = body.get("depends_on_task_id") or body.get("task_id")
            dependency = self._get("tasks", tenant, dependency_id, "Dependency task")
            if dependency["project_id"] != row["project_id"] or dependency["id"] == row["id"]:
                raise HTTPException(422, "Dependency must be another task in the same project")
            if self._would_cycle(tenant, row["id"], dependency["id"]):
                raise HTTPException(409, "Task dependency would create a cycle")
            deps = self._dependencies.setdefault((tenant, row["id"]), [])
            if dependency["id"] in deps:
                raise HTTPException(409, "Task dependency already exists")
            deps.append(dependency["id"])
            row["dependencies"] = list(deps)
        elif op == "tasks.assignees.create":
            ids = body.get("employee_ids") or ([body["employee_id"]] if body.get("employee_id") else [])
            if not isinstance(ids, list) or not ids or any(not isinstance(value, str) or not value.strip() for value in ids):
                raise HTTPException(422, "employee_id or employee_ids is required")
            row["assignees"] = sorted(set(row.get("assignees", [])) | set(ids))
        elif op in {"tasks.comments.create", "tasks.attachments.create", "tasks.work_logs.create"}:
            key = op.split(".")[1]
            table = {"comments": "comments", "attachments": "attachments", "work_logs": "work_logs"}[key]
            if key == "comments":
                self._only_fields(body, {"text", "kind"}, "comment")
                self._string_fields(body, {"text", "kind"}, "comment", required={"text"})
            if key == "attachments":
                self._only_fields(body, {"document_id", "name", "storage_key", "file_name", "mime_type", "size"}, "attachment")
                if not body.get("document_id") and not body.get("storage_key"):
                    raise HTTPException(422, "document_id or storage_key is required")
                self._string_fields(body, {"document_id", "name", "storage_key", "file_name", "mime_type"}, "attachment")
            if key == "work_logs":
                self._only_fields(body, {"employee_id", "hours", "note", "work_date", "started_at", "ended_at"}, "work log")
                if not body.get("employee_id") or "hours" not in body:
                    raise HTTPException(422, "employee_id and hours are required")
                body["hours"] = self._number(body["hours"], "hours", minimum=0.0000001)
                if body.get("work_date"):
                    self._validate_dates({"work_date": body["work_date"]}, "work_date", "work_date")
            linked = self._new(table, tenant, body, now,
                foreign={"project_id": row["project_id"], "task_id": row["id"]})
            return self._envelope(op, item=linked)
        elif op == "tasks.work_logs.list":
            return self._envelope(op, items=self._list("work_logs", tenant, {"task_id": row["id"]}))
        else:
            raise HTTPException(404, "Unknown task operation")
        return self._envelope(op, item=row)

    def _would_cycle(self, tenant: str, task_id: str, dependency_id: str) -> bool:
        """A dependency edge task -> prerequisite must remain acyclic."""
        pending = [dependency_id]
        visited: set[str] = set()
        while pending:
            current = pending.pop()
            if current == task_id:
                return True
            if current in visited:
                continue
            visited.add(current)
            pending.extend(self._dependencies.get((tenant, current), []))
        return False
