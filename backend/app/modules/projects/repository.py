"""Tenant-scoped, process-local Projects repository for this development stage."""

from __future__ import annotations

import asyncio
import copy
import math
from datetime import date, datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi import HTTPException

from .contracts import SettingsActor


from .projects.repository import ProjectsRepositoryMixin
from .department_report.repository import DepartmentReportRepositoryMixin
from .benefits.repository import BenefitsRepositoryMixin
from .benefit_measurements.repository import BenefitMeasurementsRepositoryMixin
from .roi.repository import RoiRepositoryMixin
from .tasks.repository import TasksRepositoryMixin
from .teams.repository import TeamsRepositoryMixin
from .progress.repository import ProgressRepositoryMixin

class InMemoryProjectsBackend(ProjectsRepositoryMixin, DepartmentReportRepositoryMixin, BenefitsRepositoryMixin, BenefitMeasurementsRepositoryMixin, RoiRepositoryMixin, TasksRepositoryMixin, TeamsRepositoryMixin, ProgressRepositoryMixin):
    def __init__(self) -> None:
        self._tables: dict[str, dict[tuple[str, str], dict[str, Any]]] = {
            key: {} for key in ("projects", "tasks", "milestones", "documents", "materials",
                "cost_entries", "progress", "work_logs", "comments", "attachments",
                "benefits", "benefit_measurements")
        }
        self._teams: dict[tuple[str, str], dict[str, dict[str, Any]]] = {}
        self._dependencies: dict[tuple[str, str], list[str]] = {}
        self._lock = asyncio.Lock()

    async def execute(self, operation: str, *, actor: SettingsActor, tenant_id: str,
                      resource_id: str | None = None, payload: dict[str, Any] | None = None,
                      query: dict[str, str] | None = None) -> dict[str, Any]:
        payload, query = dict(payload or {}), dict(query or {})
        async with self._lock:
            return self._execute(operation, tenant_id, resource_id, payload, query, actor)

    def _execute(self, op: str, tenant: str, rid: str | None, body: dict[str, Any], query: dict[str, str], actor: SettingsActor):
        now = datetime.now(timezone.utc).isoformat()
        if op == "projects.department_report.read":
            return self._department_report(tenant, query=query)
        if op.startswith("projects."):
            return self._projects(op, tenant, rid, body, now, actor)
        if op.startswith("tasks."):
            return self._tasks(op, tenant, rid, body, now)
        if op.startswith("teams."):
            return self._teams_op(op, tenant, rid, body)
        if op.startswith("progress.") or op.startswith("milestones."):
            return self._progress(op, tenant, rid, body, now)
        raise HTTPException(404, "Unknown Projects operation")

    def _table(self, name):
        return self._tables[name]

    def _get(self, table, tenant, rid, label):
        row = self._table(table).get((tenant, rid or ""))
        if row is None or row.get("archived"):
            raise HTTPException(404, f"{label} not found")
        return row

    def _list(self, table, tenant, filters=None):
        filters = filters or {}
        rows = [copy.deepcopy(row) for (t, _), row in self._table(table).items()
                if t == tenant and not row.get("archived")
                and all(row.get(k) == v for k, v in filters.items() if v is not None)]
        return rows

    def _envelope(self, op, *, item=None, items=None, **extra):
        result = {"operation": op, "mode": "in_memory_smoke"}
        if item is not None:
            result["item"] = copy.deepcopy(item)
        if items is not None:
            result["items"] = copy.deepcopy(items)
        result.update(extra)
        return result

    def _new(self, table, tenant, body, now, *, foreign=None):
        row = {**body, "id": str(uuid4()), "tenant_id": tenant,
               "created_at": now, "updated_at": now, "archived": False}
        if foreign:
            row.update(foreign)
        self._table(table)[(tenant, row["id"])] = row
        return row

    @staticmethod
    def _only_fields(body: dict[str, Any], allowed: set[str], label: str) -> None:
        unsupported = set(body) - allowed
        if unsupported:
            raise HTTPException(422, f"Unsupported {label} field(s): {', '.join(sorted(unsupported))}")

    @staticmethod
    def _string_fields(body: dict[str, Any], fields: set[str], label: str,
                       *, required: set[str] | None = None) -> None:
        required = required or set()
        for key in fields:
            if key not in body:
                if key in required:
                    raise HTTPException(422, f"{key} is required")
                continue
            value = body[key]
            if value is None and key not in required:
                continue
            if not isinstance(value, str) or (key in required and not value.strip()):
                raise HTTPException(422, f"{key} must be a non-empty string")

    @staticmethod
    def _number(value: Any, label: str, *, minimum: float | None = None,
                maximum: float | None = None) -> float:
        try:
            number = float(value)
        except (TypeError, ValueError) as exc:
            raise HTTPException(422, f"{label} must be numeric") from exc
        if not math.isfinite(number):
            raise HTTPException(422, f"{label} must be finite")
        if minimum is not None and number < minimum:
            raise HTTPException(422, f"{label} must be at least {minimum}")
        if maximum is not None and number > maximum:
            raise HTTPException(422, f"{label} must be at most {maximum}")
        return number

    @staticmethod
    def _validate_dates(body: dict[str, Any], start_key: str, end_key: str) -> None:
        parsed = {}
        for key in (start_key, end_key):
            if body.get(key) is not None:
                try:
                    parsed[key] = date.fromisoformat(str(body[key])[:10])
                except ValueError as exc:
                    raise HTTPException(422, f"{key} must be an ISO date") from exc
        if start_key in parsed and end_key in parsed and parsed[end_key] < parsed[start_key]:
            raise HTTPException(422, f"{end_key} cannot be before {start_key}")
