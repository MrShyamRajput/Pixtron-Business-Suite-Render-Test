"""Existing benefit measurements repository implementation."""
from __future__ import annotations
from typing import Any
from fastapi import HTTPException
from ..contracts import SettingsActor
from datetime import date


class BenefitMeasurementsRepositoryMixin:
    def _measurements_op(self, op: str, tenant: str, project: dict[str, Any],
                         body: dict[str, Any], now: str, actor: SettingsActor) -> dict[str, Any]:
        benefit = self._get("benefits", tenant, body.get("benefit_id"), "Project benefit")
        if benefit["project_id"] != project["id"]:
            raise HTTPException(404, "Project benefit not found")
        if op == "projects.benefit_measurements.list":
            rows = self._list("benefit_measurements", tenant, {"benefit_id": benefit["id"]})
            rows.sort(key=lambda row: (row["period_start"], row["period_end"], row["created_at"]))
            return self._envelope(op, items=rows)
        if op == "projects.benefit_measurements.create":
            allowed = {"project_id", "benefit_id", "period_start", "period_end", "measured_value",
                "savings_amount", "evidence_reference", "source", "measurement_note", "supersedes_measurement_id"}
            self._only_fields(body, allowed, "benefit measurement")
            self._string_fields(body, {"evidence_reference", "source", "measurement_note", "supersedes_measurement_id"}, "benefit measurement")
            if not body.get("period_start") or not body.get("period_end") or body.get("measured_value") is None:
                raise HTTPException(422, "period_start, period_end, and measured_value are required")
            if not body.get("evidence_reference") and not body.get("source"):
                raise HTTPException(422, "evidence_reference or source is required")
            self._validate_dates(body, "period_start", "period_end")
            if date.fromisoformat(str(body["period_end"])[:10]) < date.fromisoformat(str(body["period_start"])[:10]):
                raise HTTPException(422, "period_end cannot be before period_start")
            body["measured_value"] = self._number(body["measured_value"], "measured_value")
            if benefit["benefit_type"] == "financial":
                if body.get("savings_amount") is None:
                    raise HTTPException(422, "financial measurements require savings_amount")
                body["savings_amount"] = self._number(body["savings_amount"], "savings_amount")
            elif body.get("savings_amount") is not None:
                raise HTTPException(422, "non-financial measurements cannot set savings_amount")
            active_periods = [row for (t, _), row in self._table("benefit_measurements").items()
                if t == tenant and row["benefit_id"] == benefit["id"]
                and row["period_start"] == body["period_start"] and row["period_end"] == body["period_end"]
                and row.get("superseded_at") is None]
            supersedes_id = body.get("supersedes_measurement_id")
            previous = None
            if active_periods:
                if not supersedes_id:
                    raise HTTPException(409, "A measurement already exists for this period; provide supersedes_measurement_id to correct it")
                previous = self._get("benefit_measurements", tenant, supersedes_id, "Measurement to supersede")
                if previous not in active_periods:
                    raise HTTPException(409, "supersedes_measurement_id must be the active measurement for this benefit period")
            elif supersedes_id:
                raise HTTPException(409, "No active measurement exists for the supplied period")
            clean_body = {key: value for key, value in body.items() if key != "supersedes_measurement_id"}
            row = self._new("benefit_measurements", tenant, clean_body, now, foreign={
                "project_id": project["id"], "benefit_id": benefit["id"],
                "verification_status": "pending", "recorded_by": actor.subject_id,
                "supersedes_measurement_id": supersedes_id})
            if previous is not None:
                previous.update(superseded_at=now, superseded_by_id=row["id"])
            return self._envelope(op, item=row)
        if op == "projects.benefit_measurements.verify":
            self._only_fields(body, {"project_id", "benefit_id", "measurement_id", "status", "note"}, "verification")
            self._string_fields(body, {"status", "note"}, "verification", required={"status"})
            status = body.get("status")
            if status not in {"verified", "rejected"}:
                raise HTTPException(422, "status must be verified or rejected")
            measurement = self._get("benefit_measurements", tenant, body.get("measurement_id"), "Measurement")
            if measurement["project_id"] != project["id"] or measurement["benefit_id"] != benefit["id"]:
                raise HTTPException(404, "Project benefit measurement not found")
            if measurement.get("superseded_at") is not None:
                raise HTTPException(409, "Superseded measurements cannot be verified")
            if measurement["verification_status"] != "pending":
                raise HTTPException(409, "Only pending measurements can be verified or rejected")
            measurement.update(verification_status=status, verification_note=body.get("note"),
                verified_by=actor.subject_id, verified_at=now, updated_at=now)
            return self._envelope(op, item=measurement)
        raise HTTPException(404, "Unknown measurement operation")
