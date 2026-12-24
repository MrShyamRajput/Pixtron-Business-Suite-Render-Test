"""Existing roi repository implementation."""
from __future__ import annotations
from typing import Any


class RoiRepositoryMixin:
    def _roi_data(self, tenant: str, project: dict[str, Any]) -> dict[str, Any]:
        benefits = self._list("benefits", tenant, {"project_id": project["id"]})
        all_measurements = self._list("benefit_measurements", tenant, {"project_id": project["id"]})
        measurements = [row for row in all_measurements if row.get("superseded_at") is None]
        verified = [row for row in measurements if row.get("verification_status") == "verified"]
        financial_benefits = [row for row in benefits if row["benefit_type"] == "financial"]
        currencies = sorted({row["currency"] for row in financial_benefits})
        items = []
        for benefit in benefits:
            own = [row for row in measurements if row["benefit_id"] == benefit["id"]]
            own_verified = [row for row in own if row["verification_status"] == "verified"]
            items.append({"benefit_id": benefit["id"], "name": benefit["name"],
                "benefit_type": benefit["benefit_type"], "metric": benefit["metric"],
                "unit": benefit["unit"], "baseline_value": benefit["baseline_value"],
                "target_savings": benefit["target_savings"], "currency": benefit.get("currency"),
                "verified_savings_amount": sum(float(row.get("savings_amount") or 0) for row in own_verified),
                "latest_verified_value": max(own_verified, key=lambda row: (row["period_end"], row["created_at"])).get("measured_value") if own_verified else None,
                "verified_measurements": len(own_verified), "pending_measurements": sum(1 for row in own if row["verification_status"] == "pending")})
        verified_financial = [row for row in verified if row["benefit_id"] in {b["id"] for b in financial_benefits}]
        return {"operation": "projects.roi.read", "mode": "in_memory_smoke", "project_id": project["id"],
            "benefits": items, "financial_currencies": currencies,
            "financial_benefit_count": len(financial_benefits),
            "target_savings_amount": sum(float(row["target_savings"]) for row in financial_benefits),
            "cumulative_verified_savings": sum(float(row.get("savings_amount") or 0) for row in verified_financial),
            "verified_measurements": verified_financial,
            "measurement_coverage": {"total": len(all_measurements), "active": len(measurements),
                "verified": len(verified), "pending": sum(1 for row in measurements if row["verification_status"] == "pending"),
                "rejected": sum(1 for row in measurements if row["verification_status"] == "rejected"),
                "superseded": len(all_measurements) - len(measurements)},
            "local_investment": sum(float(row.get("amount") or 0) for row in self._list("cost_entries", tenant, {"project_id": project["id"]})),
            "currency": currencies[0] if len(currencies) == 1 else None}
