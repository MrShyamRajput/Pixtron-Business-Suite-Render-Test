"""Existing roi service implementation."""
from __future__ import annotations
from typing import Any


class RoiServiceMixin:
    @staticmethod
    def _calculate_roi(data: dict[str, Any], investment: Any, currency: str | None,
                       investment_source: str) -> dict[str, Any]:
        from fastapi import HTTPException
        try:
            investment = float(investment)
        except (TypeError, ValueError) as exc:
            raise HTTPException(502, "Finance investment amount must be numeric") from exc
        if investment < 0 or investment != investment or investment in {float("inf"), float("-inf")}:
            raise HTTPException(502, "Finance investment amount must be finite and non-negative")
        currencies = set(data.get("financial_currencies", []))
        if currency:
            currencies.add(currency)
        if len(currencies) > 1:
            raise HTTPException(409, "ROI cannot combine financial benefits and investment in different currencies")
        currency = next(iter(currencies), None)
        savings = float(data.get("cumulative_verified_savings", 0))
        measurements = sorted(data.get("verified_measurements", []), key=lambda row: (row["period_end"], row["period_start"]))
        cumulative = 0.0
        payback_period = None
        for row in measurements:
            cumulative += float(row["savings_amount"])
            if investment > 0 and cumulative >= investment:
                payback_period = {"period_start": row["period_start"], "period_end": row["period_end"],
                                  "measurement_id": row["id"]}
                break
        return {"operation": "projects.roi.read", "item": {"project_id": data["project_id"], "benefits": data["benefits"],
            "financial_benefit_count": data["financial_benefit_count"],
            "target_savings_amount": data["target_savings_amount"],
            "total_project_investment": investment, "investment_source": investment_source,
            "currency": currency, "cumulative_verified_savings": savings,
            "roi_percent": round(((savings - investment) / investment) * 100, 4) if investment > 0 else None,
            "payback_status": "not_applicable" if investment == 0 else ("reached" if payback_period else "not_reached"),
            "payback_period": payback_period,
            "measurement_coverage": data["measurement_coverage"]}}
