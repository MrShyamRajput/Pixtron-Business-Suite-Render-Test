"""Existing benefits repository implementation."""
from __future__ import annotations
from typing import Any
from fastapi import HTTPException
import copy


class BenefitsRepositoryMixin:
    def _benefits_op(self, op: str, tenant: str, project: dict[str, Any],
                     body: dict[str, Any], now: str) -> dict[str, Any]:
        project_id = project["id"]
        if op == "projects.benefits.list":
            return self._envelope(op, items=self._list("benefits", tenant, {"project_id": project_id}))
        if op == "projects.benefits.create":
            allowed = {"project_id", "name", "benefit_type", "metric", "unit", "measurement_method",
                "baseline_value", "target_savings", "currency", "owner_employee_id",
                "baseline_period_start", "baseline_period_end", "review_frequency"}
            self._only_fields(body, allowed, "benefit")
            self._string_fields(body, {"name", "benefit_type", "metric", "unit", "measurement_method",
                "currency", "owner_employee_id", "review_frequency"}, "benefit",
                required={"name", "benefit_type", "metric", "unit", "measurement_method", "owner_employee_id"})
            if body["benefit_type"] not in {"financial", "non_financial"}:
                raise HTTPException(422, "benefit_type must be financial or non_financial")
            if body.get("baseline_value") is None or body.get("target_savings") is None:
                raise HTTPException(422, "baseline_value and target_savings are required")
            body["baseline_value"] = self._number(body["baseline_value"], "baseline_value", minimum=0)
            body["target_savings"] = self._number(body["target_savings"], "target_savings", minimum=0)
            if body["benefit_type"] == "financial":
                currency = body.get("currency")
                if not currency or len(currency) != 3 or not currency.isalpha() or currency.upper() != currency:
                    raise HTTPException(422, "financial benefits require a three-letter uppercase currency")
            elif body.get("currency") is not None:
                raise HTTPException(422, "currency is only valid for financial benefits")
            self._validate_dates(body, "baseline_period_start", "baseline_period_end")
            row = self._new("benefits", tenant, body, now, foreign={"project_id": project_id})
            return self._envelope(op, item=row)
        benefit = self._get("benefits", tenant, body.get("benefit_id"), "Project benefit")
        if benefit["project_id"] != project_id:
            raise HTTPException(404, "Project benefit not found")
        if op == "projects.benefits.read":
            item = copy.deepcopy(benefit)
            item["measurements"] = self._list("benefit_measurements", tenant, {"benefit_id": benefit["id"]})
            return self._envelope(op, item=item)
        if op == "projects.benefits.update":
            allowed = {"project_id", "benefit_id", "name", "metric", "unit", "measurement_method",
                "baseline_value", "target_savings", "currency", "owner_employee_id",
                "baseline_period_start", "baseline_period_end", "review_frequency"}
            self._only_fields(body, allowed, "benefit update")
            clean = {key: value for key, value in body.items() if key not in {"project_id", "benefit_id"}}
            has_measurements = any(row["benefit_id"] == benefit["id"]
                for (t, _), row in self._table("benefit_measurements").items() if t == tenant)
            immutable_after_measurement = {"metric", "unit", "measurement_method", "baseline_value", "currency",
                "baseline_period_start", "baseline_period_end"}
            if has_measurements and set(clean) & immutable_after_measurement:
                raise HTTPException(409, "Baseline and measurement definition are immutable after measurements exist")
            string_fields = {key for key in ("name", "metric", "unit", "measurement_method", "currency",
                "owner_employee_id", "review_frequency") if key in clean}
            self._string_fields(clean, string_fields, "benefit update", required=string_fields)
            if "currency" in clean:
                currency = clean["currency"]
                if benefit["benefit_type"] != "financial" or len(currency) != 3 or not currency.isalpha() or currency.upper() != currency:
                    raise HTTPException(422, "currency must be a 3-letter uppercase code for a financial benefit")
            for key in ("baseline_value", "target_savings"):
                if key in clean:
                    clean[key] = self._number(clean[key], key, minimum=0)
            self._validate_dates({**{k: benefit.get(k) for k in ("baseline_period_start", "baseline_period_end")}, **clean},
                "baseline_period_start", "baseline_period_end")
            benefit.update(clean, updated_at=now)
            return self._envelope(op, item=benefit)
        raise HTTPException(404, "Unknown benefit operation")
