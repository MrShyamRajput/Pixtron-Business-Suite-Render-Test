"""Static record shapes used by the planning module.

Existing repositories retain their flexible stored representations.
"""
from typing import Any, TypedDict


class PlanRecord(TypedDict, total=False):
    id: str
    tenant_id: str
    status: str
    created_at: str
    updated_at: str
    metadata: dict[str, Any]
    project_name: str
    sales_order_id: str
