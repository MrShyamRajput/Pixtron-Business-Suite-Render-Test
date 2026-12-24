"""Static record shapes used by the projects module.

Existing repositories retain their flexible stored representations.
"""
from typing import Any, TypedDict


class ProjectRecord(TypedDict, total=False):
    id: str
    tenant_id: str
    status: str
    created_at: str
    updated_at: str
    metadata: dict[str, Any]
