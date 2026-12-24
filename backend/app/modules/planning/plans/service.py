"""Existing plans service implementation."""
from __future__ import annotations
from typing import Any
from fastapi import HTTPException
from ..contracts import SettingsActor


class PlansServiceMixin:
    async def _create_projects_record(self, actor: SettingsActor, tenant_id: str,
                                      plan: dict[str, Any], completion: dict[str, Any]) -> dict[str, Any]:
        if self.integrations is None:
            raise HTTPException(503, "Projects integration is not configured; Planning is complete and project sync can be retried")
        schedule_result = await self.backend.execute("planning.schedule.read", actor=actor,
            tenant_id=tenant_id, resource_id=plan["id"], payload={}, query={})
        schedule = schedule_result.get("item") if isinstance(schedule_result, dict) else None
        if not isinstance(schedule, dict):
            raise HTTPException(502, "Planning schedule could not be read for the Projects handoff")
        project_payload = {
            "name": plan["title"],
            "planning_plan_id": plan["id"],
            "planning_reference": plan.get("planning_reference"),
            "opportunity_id": plan.get("opportunity_id"),
            "customer_id": plan.get("customer_id"),
            "sales_order_id": plan.get("sales_order_id"),
            "type": "New Project",
            "description": completion.get("completion_summary"),
            "priority": plan.get("priority", "normal"),
            "start_date": schedule.get("start_date"),
            "deadline": schedule.get("deadline"),
            "status": "planned",
        }
        response = await self.integrations.dispatch("projects", "projects.create",
            actor=actor, tenant_id=tenant_id, payload=project_payload)
        if isinstance(response, dict) and isinstance(response.get("item"), dict):
            response = response["item"]
        if not isinstance(response, dict) or not response.get("id"):
            raise HTTPException(502, "Projects integration returned an invalid project response")
        linked_documents = await self._sync_plan_documents_to_project(actor, tenant_id, plan, response)
        if linked_documents is not None:
            response = {**response, "planning_documents_linked": linked_documents}
        return response

    async def _sync_plan_documents_to_project(self, actor: SettingsActor, tenant_id: str,
                                               plan: dict[str, Any], project: dict[str, Any]) -> int | None:
        """Carry the same central file references onto the created project, without re-uploading bytes."""
        if self.integrations is None:
            return None
        configured = getattr(self.integrations, "is_configured", None)
        if configured is not None and not configured("documents"):
            return None
        source = await self.integrations.dispatch("documents", "documents.links.list",
            actor=actor, tenant_id=tenant_id,
            payload={"record_type": "planning_plan", "record_id": plan["id"]})
        rows = source.get("items", []) if isinstance(source, dict) else None
        if not isinstance(rows, list):
            raise HTTPException(502, "Documents integration returned an invalid Planning document list")
        if not rows:
            return 0
        destination = await self.integrations.dispatch("projects", "projects.documents.list",
            actor=actor, tenant_id=tenant_id, payload={"project_id": project["id"]})
        existing_rows = destination.get("items", []) if isinstance(destination, dict) else None
        if not isinstance(existing_rows, list):
            raise HTTPException(502, "Projects integration returned an invalid project document list")
        existing = {row.get("id") for row in existing_rows if isinstance(row, dict)}
        linked = 0
        for document in rows:
            document_id = document.get("id") if isinstance(document, dict) else None
            if not isinstance(document_id, str) or document_id in existing:
                continue
            await self.integrations.dispatch("projects", "projects.documents.create",
                actor=actor, tenant_id=tenant_id,
                payload={"project_id": project["id"], "document_id": document_id})
            existing.add(document_id)
            linked += 1
        return linked
