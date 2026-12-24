"""Tenant-scoped process-memory adapter for local Planning development only."""
from __future__ import annotations

from .models import PlanRecord

import asyncio
import copy
import re
from datetime import date, datetime, timedelta, timezone
from typing import Any
from uuid import uuid4

from fastapi import HTTPException
from .contracts import SettingsActor

from .schemas import DEFAULT_HARDWARE_COMPONENTS


from .plans.repository import PlansRepositoryMixin
from .opportunities.repository import OpportunitiesRepositoryMixin
from .customization.repository import CustomizationRepositoryMixin
from .requirements.repository import RequirementsRepositoryMixin
from .schedule.repository import ScheduleRepositoryMixin
from .work_items.repository import WorkItemsRepositoryMixin
from .hardware_components.repository import HardwareComponentsRepositoryMixin

class InMemoryPlanningBackend(PlansRepositoryMixin, OpportunitiesRepositoryMixin, CustomizationRepositoryMixin, RequirementsRepositoryMixin, ScheduleRepositoryMixin, WorkItemsRepositoryMixin, HardwareComponentsRepositoryMixin):
    def __init__(self) -> None:
        self.plans: dict[tuple[str, str], PlanRecord] = {}
        self.custom_components: dict[tuple[str, str], dict[str, Any]] = {}
        self.requirements: dict[tuple[str, str], dict[str, Any]] = {}
        self.schedules: dict[tuple[str, str], dict[str, Any]] = {}
        self.work_items: dict[tuple[str, str], dict[str, Any]] = {}
        self.idempotency: dict[tuple[str, str], tuple[str, str, str, str]] = {}
        self._lock = asyncio.Lock()

    async def execute(self, operation: str, *, actor: SettingsActor, tenant_id: str,
                      resource_id: str | None = None, payload: dict[str, Any] | None = None,
                      query: dict[str, str] | None = None) -> dict[str, Any]:
        async with self._lock:
            return self._execute(operation, tenant_id, resource_id, dict(payload or {}),
                                 dict(query or {}), actor)

    def _execute(self, op: str, tenant: str, rid: str | None, body: dict[str, Any],
                 query: dict[str, str], actor: SettingsActor) -> dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        if op == "planning.hardware_components.list":
            custom = [copy.deepcopy(row) for (t, _), row in self.custom_components.items() if t == tenant]
            defaults = [{"id": f"standard:{name.casefold().replace(' ', '-')}", "name": name,
                         "is_standard": True, "is_custom": False} for name in DEFAULT_HARDWARE_COMPONENTS]
            return self._envelope(op, items=defaults + custom, count=len(defaults) + len(custom))
        if op == "planning.hardware_components.create":
            self._only(body, {"name", "description", "created_by"}, "hardware component")
            name = self._text(body, "name", required=True, max_len=100)
            if name.casefold() in {n.casefold() for n in DEFAULT_HARDWARE_COMPONENTS} or any(
                    row["name"].casefold() == name.casefold() for row in self._component_rows(tenant)):
                raise HTTPException(409, "Hardware component already exists")
            row = {"id": str(uuid4()), "tenant_id": tenant, "name": name,
                   "description": self._optional_text(body, "description", 500),
                   "is_standard": False, "is_custom": True, "created_by": actor.subject_id,
                   "created_at": now}
            self.custom_components[(tenant, row["id"])] = row
            return self._envelope(op, item=row)
        if op == "planning.plans.create_from_sales":
            return self._create_plan(tenant, body, now)
        if op == "planning.plans.create_project_from_sales":
            return self._create_project_plan(tenant, body, now)
        if op == "planning.opportunities.stage_event":
            return self._create_plan_from_opportunity(tenant, body, now, actor)
        if op == "planning.plans.list":
            rows = [copy.deepcopy(row) for (t, _), row in self.plans.items() if t == tenant
                    and (not query.get("status") or row["status"] == query["status"])
                    and (not query.get("serial_number") or row["serial_number"] == query["serial_number"])
                    and (not query.get("sales_order_id") or row["sales_order_id"] == query["sales_order_id"])]
            return self._envelope(op, items=rows, count=len(rows))
        if op == "planning.sales_order_plans.list":
            rows = [copy.deepcopy(row) for (t, _), row in self.plans.items() if t == tenant and row["sales_order_id"] == rid]
            return self._envelope(op, items=rows, count=len(rows))
        if op.startswith("planning.plans."):
            return self._plans(op, tenant, rid, body, now, actor)
        if op.startswith("planning.customization."):
            return self._customization(op, tenant, rid, body, now)
        if op.startswith("planning.requirements."):
            return self._requirements(op, tenant, rid, body, now)
        if op.startswith("planning.schedule."):
            return self._schedule(op, tenant, rid, body, now)
        if op.startswith("planning.work_items."):
            return self._work_items(op, tenant, rid, body, query, now, actor)
        raise HTTPException(404, "Unknown Planning operation")















    @staticmethod
    def _get(table, tenant, rid, label):
        row = table.get((tenant, rid or ""))
        if row is None or row.get("archived"): raise HTTPException(404, f"{label} not found")
        return row

    @staticmethod
    def _envelope(op, *, item=None, items=None, **extra):
        out = {"operation": op, "mode": "in_memory_smoke"}
        if item is not None: out["item"] = copy.deepcopy(item)
        if items is not None: out["items"] = copy.deepcopy(items)
        out.update(extra)
        return out

    @staticmethod
    def _only(body, allowed, label):
        unknown = set(body) - set(allowed)
        if unknown: raise HTTPException(422, f"Unsupported {label} field(s): {', '.join(sorted(unknown))}")

    @staticmethod
    def _text(body, key, *, required=False, max_len=4000):
        value = body.get(key)
        if value is None and not required: return None
        if not isinstance(value, str) or not value.strip(): raise HTTPException(422, f"{key} must be a non-empty string")
        value = value.strip()
        if len(value) > max_len: raise HTTPException(422, f"{key} exceeds {max_len} characters")
        return value

    @classmethod
    def _optional_text(cls, body, key, max_len):
        value = body.get(key)
        if value is None: return None
        return cls._text(body, key, max_len=max_len)

    @classmethod
    def _string_list(cls, value, key):
        if not isinstance(value, list) or any(not isinstance(item, str) or not item.strip() for item in value):
            raise HTTPException(422, f"{key} must be an array of non-empty strings")
        if len(value) > 100: raise HTTPException(422, f"{key} may contain at most 100 entries")
        return list(dict.fromkeys(item.strip() for item in value))

    @classmethod
    def _unique_text_ids(cls, value, key):
        return cls._string_list(value, key)
