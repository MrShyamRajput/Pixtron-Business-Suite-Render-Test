"""Tenant-safe Planning orchestration and Sales-owned serial integration."""
from __future__ import annotations

from .schemas import JsonObject

from typing import Any
from uuid import UUID
from fastapi import HTTPException
from .contracts import AuthenticationRequired, AuthorizationDenied, SettingsActor
from .contracts import contains_client_tenant_id
from .contracts import PlanningAuditPort, PlanningBackendPort, PlanningIntegrationPort, PlanningPolicyPort


from .plans.service import PlansServiceMixin
from .sales.service import SalesServiceMixin
from app.modules.settings.scopes import active_membership

class PlanningService(PlansServiceMixin, SalesServiceMixin):
    def __init__(self, *, backend: PlanningBackendPort, policy: PlanningPolicyPort,
                 audit: PlanningAuditPort, integrations: PlanningIntegrationPort | None = None,
                 employee_directory=None) -> None:
        self.backend, self.policy, self.audit, self.integrations = backend, policy, audit, integrations
        self.employee_directory = employee_directory

    async def execute(self, operation: str, *, actor: SettingsActor | None,
                      resource_id: str | None = None, payload: JsonObject | None = None,
                      query: dict[str, str] | None = None,
                      path_params: dict[str, str] | None = None,
                      idempotency_key: str | None = None) -> Any:
        tracker = getattr(self.audit, "track", None)
        if tracker is None:
            return await self._execute(operation, actor, resource_id, payload, query,
                                       path_params, idempotency_key)
        async with tracker(module="planning", operation=operation,
                actor_id=actor.subject_id if actor else None,
                tenant_id=actor.tenant_id if actor else None, entity_id=resource_id,
                metadata={"query": query or {}}):
            return await self._execute(operation, actor, resource_id, payload, query,
                                       path_params, idempotency_key)

    async def _execute(self, operation: str, actor: SettingsActor | None,
                       resource_id: str | None, payload: JsonObject | None,
                       query: dict[str, str] | None, path_params: dict[str, str] | None,
                       idempotency_key: str | None) -> Any:
        if actor is None:
            await self._security_event(actor, operation, "denied")
            raise AuthenticationRequired("Authentication is required")
        if not actor.tenant_id:
            await self._security_event(actor, operation, "denied")
            raise AuthorizationDenied("A tenant context is required")
        if contains_client_tenant_id(payload) or contains_client_tenant_id(query):
            await self._security_event(actor, operation, "denied")
            raise ValueError("tenant_id is derived from the authenticated context")
        tenant_id = actor.tenant_id
        params = path_params or {}
        scoped_id = resource_id or params.get("plan_id") or params.get("sales_order_id") or params.get("requirement_id") or params.get("work_item_id")
        if not await self.policy.authorize(actor, operation, tenant_id=tenant_id, resource_id=scoped_id):
            await self._security_event(actor, operation, "denied")
            raise AuthorizationDenied("Permission denied")

        if operation in {"planning.work_items.create", "planning.work_items.update"} \
                and payload is not None and "assignee_ids" in payload:
            assignees = payload["assignee_ids"]
            if not isinstance(assignees, list):
                raise HTTPException(422, "assignee_ids must be an array of active HR employee UUIDs")
            try:
                tenant_uuid = UUID(tenant_id)
                employee_ids = [UUID(str(value)) for value in assignees]
            except (TypeError, ValueError, AttributeError) as exc:
                raise HTTPException(422, "assignee_ids must contain valid HR employee UUIDs") from exc
            if any(active_membership(self.employee_directory, tenant_uuid, employee_id) is None
                   for employee_id in employee_ids):
                raise HTTPException(422, "Each assignee must be an active HR employee in this company")

        forwarded = dict(payload or {})

        if operation in {"planning.documents.list", "planning.documents.create"}:
            plan_id = params.get("plan_id")
            # Confirm tenant-scoped plan existence before asking Documents to create a record link.
            await self.backend.execute("planning.plans.read", actor=actor, tenant_id=tenant_id,
                resource_id=plan_id, payload={}, query={})
            if self.integrations is None:
                raise HTTPException(503, "Documents integration is not configured")
            if operation == "planning.documents.list":
                return await self.integrations.dispatch("documents", "documents.links.list",
                    actor=actor, tenant_id=tenant_id,
                    payload={"record_type": "planning_plan", "record_id": plan_id})
            body = dict(payload or {})
            unknown = set(body) - {"document_id"}
            if unknown:
                raise HTTPException(422, f"Unsupported Planning document field(s): {', '.join(sorted(unknown))}")
            document_id = body.get("document_id")
            if not isinstance(document_id, str) or not document_id.strip():
                raise HTTPException(422, "document_id is required")
            return await self.integrations.dispatch("documents", "documents.attach",
                actor=actor, tenant_id=tenant_id, payload={"document_id": document_id,
                    "record_type": "planning_plan", "record_id": plan_id})

        if operation == "planning.opportunities.stage_event":
            body = dict(payload or {})
            allowed = {"opportunity_id", "stage", "opportunity_name", "account_name", "amount",
                       "close_date", "assigned_to", "priority", "notes"}
            unknown = set(body) - allowed
            if unknown:
                raise HTTPException(422, f"Unsupported opportunity stage event field(s): {', '.join(sorted(unknown))}")
            if not body.get("opportunity_id") or not body.get("stage"):
                raise HTTPException(422, "opportunity_id and stage are required")
            if str(body["stage"]).casefold().replace("_", " ").replace("-", " ").strip() == "closed won":
                if not body.get("opportunity_name"):
                    raise HTTPException(422, "opportunity_name is required for a Closed Won opportunity")
            forwarded = {**body, "created_by": actor.subject_id}
            return await self.backend.execute(operation, actor=actor, tenant_id=tenant_id,
                payload=forwarded, query=query)

        if operation == "planning.sales.serial_items.list":
            rows = await self._sales_serials(actor, tenant_id, params["sales_order_id"])
            return {"operation": operation, "source_module": "sales", "items": rows, "count": len(rows)}
        if operation == "planning.sales.order_items.list":
            rows = await self._sales_order_items(actor, tenant_id, params["sales_order_id"])
            for row in rows:
                row["planning_options"] = ["customization"] if row.get("serial_number") else ["new_project"]
            return {"operation": operation, "source_module": "sales", "items": rows, "count": len(rows)}
        if operation == "planning.plans.create_from_sales":
            body = dict(payload or {})
            allowed = {"sales_order_item_id", "serial_number", "title", "priority", "notes"}
            unknown = set(body) - allowed
            if unknown:
                raise HTTPException(422, f"Unsupported plan creation field(s): {', '.join(sorted(unknown))}")
            order_id = params["sales_order_id"]
            if not body.get("sales_order_item_id") or not body.get("serial_number"):
                raise HTTPException(422, "sales_order_item_id and serial_number are required")
            rows = await self._sales_serials(actor, tenant_id, order_id)
            serial = next((row for row in rows if row.get("sales_order_item_id") == body["sales_order_item_id"]
                           and row.get("serial_number") == body["serial_number"]), None)
            if serial is None:
                raise HTTPException(422, "The serial number and sales order item do not match the Sales order")
            if serial.get("planning_eligible") is False:
                raise HTTPException(409, "This Sales order item is not eligible for Planning")
            forwarded = {"sales_order_id": order_id, "sales_order_item_id": serial["sales_order_item_id"],
                "serial_number": serial["serial_number"], "customer_id": serial.get("customer_id"),
                "customer_name": serial.get("customer_name"), "product_id": serial.get("product_id"),
                "product_name": serial.get("product_name"), "quantity": serial.get("quantity", 1),
                "sales_order_number": serial.get("sales_order_number"), "created_by": actor.subject_id,
                "title": body.get("title"), "priority": body.get("priority", "normal"),
                "notes": body.get("notes"), "idempotency_key": idempotency_key}
            return await self.backend.execute(operation, actor=actor, tenant_id=tenant_id,
                resource_id=order_id, payload=forwarded, query=query)

        if operation == "planning.plans.create_project_from_sales":
            body = dict(payload or {})
            allowed = {"sales_order_item_id", "title", "priority", "notes"}
            unknown = set(body) - allowed
            if unknown:
                raise HTTPException(422, f"Unsupported project creation field(s): {', '.join(sorted(unknown))}")
            order_id = params["sales_order_id"]
            order_item_id = body.get("sales_order_item_id")
            if not order_item_id:
                raise HTTPException(422, "sales_order_item_id is required")
            rows = await self._sales_order_items(actor, tenant_id, order_id)
            order_item = next((row for row in rows if row.get("sales_order_item_id") == order_item_id), None)
            if order_item is None:
                raise HTTPException(422, "sales_order_item_id does not belong to this Sales order")
            if order_item.get("planning_eligible") is False:
                raise HTTPException(409, "This Sales order item is not eligible for Planning")
            if order_item.get("serial_number"):
                raise HTTPException(409, "This item has an existing product serial; use the customization workflow")
            forwarded = {
                "sales_order_id": order_id,
                "sales_order_item_id": order_item["sales_order_item_id"],
                "sales_order_number": order_item.get("sales_order_number"),
                "customer_id": order_item.get("customer_id"),
                "customer_name": order_item.get("customer_name"),
                "product_id": order_item.get("product_id"),
                "product_name": order_item.get("product_name"),
                "quantity": order_item.get("quantity", 1),
                "workflow_type": "new_project",
                "created_by": actor.subject_id,
                "title": body.get("title"),
                "priority": body.get("priority", "normal"),
                "notes": body.get("notes"),
                "idempotency_key": idempotency_key,
            }
            return await self.backend.execute(operation, actor=actor, tenant_id=tenant_id,
                resource_id=order_id, payload=forwarded, query=query)

        if operation == "planning.schedule.upsert":
            forwarded["plan_id"] = params["plan_id"]
        elif operation == "planning.requirements.create":
            forwarded["plan_id"] = params["plan_id"]
        elif operation == "planning.work_items.create":
            forwarded["plan_id"] = params["plan_id"]
        if operation == "planning.hardware_components.create":
            forwarded["created_by"] = actor.subject_id
        if operation == "planning.customization.update":
            forwarded["updated_by"] = actor.subject_id
        result = await self.backend.execute(operation, actor=actor, tenant_id=tenant_id,
            resource_id=scoped_id, payload=forwarded, query=query)
        if operation == "planning.plans.complete":
            plan = result.get("item") if isinstance(result, dict) else None
            if isinstance(plan, dict) and plan.get("workflow_type") == "new_project":
                project = await self._create_projects_record(actor, tenant_id, plan, forwarded)
                return {**result, "project": project, "project_sync": "created_or_already_linked"}
        return result





    async def _security_event(self, actor: SettingsActor | None, operation: str, outcome: str) -> None:
        emit = getattr(self.audit, "emit", None)
        if emit is not None:
            await emit(event_type=f"security.{outcome}", module="planning", operation=operation,
                outcome=outcome, actor_id=actor.subject_id if actor else None,
                tenant_id=actor.tenant_id if actor else None)
        else:
            await self.audit.record_security_event(actor=actor, operation=operation, outcome=outcome)
