"""Tenant-safe Projects orchestration with host RBAC and shared audit ports."""

from __future__ import annotations

from .schemas import JsonObject

from typing import Any

from .contracts import AuthenticationRequired, AuthorizationDenied, SettingsActor, contains_client_tenant_id

from .contracts import ProjectsAuditPort, ProjectsBackendPort, ProjectsIntegrationPort, ProjectsPolicyPort


from .roi.service import RoiServiceMixin

class ProjectsService(RoiServiceMixin):
    def __init__(self, *, backend: ProjectsBackendPort, policy: ProjectsPolicyPort,
                 audit: ProjectsAuditPort, integrations: ProjectsIntegrationPort | None = None) -> None:
        self.backend, self.policy, self.audit = backend, policy, audit
        self.integrations = integrations

    async def execute(self, operation: str, *, actor: SettingsActor | None,
                      resource_id: str | None = None, payload: JsonObject | None = None,
                      query: dict[str, str] | None = None,
                      path_params: dict[str, str] | None = None) -> Any:
        tracker = getattr(self.audit, "track", None)
        if tracker is None:
            return await self._execute(operation, actor, resource_id, payload, query, path_params)
        async with tracker(module="projects", operation=operation,
                actor_id=actor.subject_id if actor else None,
                tenant_id=actor.tenant_id if actor else None,
                entity_id=resource_id, metadata={"query": query or {}}):
            return await self._execute(operation, actor, resource_id, payload, query, path_params)

    async def _execute(self, operation, actor, resource_id, payload, query, path_params):
        if actor is None:
            await self._record_security_event(actor, operation, "denied")
            raise AuthenticationRequired("Authentication is required")
        if not actor.tenant_id:
            await self._record_security_event(actor, operation, "denied")
            raise AuthorizationDenied("A tenant context is required")
        if contains_client_tenant_id(payload) or contains_client_tenant_id(query):
            await self._record_security_event(actor, operation, "denied")
            raise ValueError("tenant_id is derived from the authenticated context")
        tenant_id = actor.tenant_id
        params = path_params or {}
        scoped_id = resource_id or params.get("project_id") or params.get("employee_id")
        if operation == "projects.department_report.read" and query and query.get("project_id"):
            scoped_id = query["project_id"]
        if not await self.policy.authorize(actor, operation, tenant_id=tenant_id, resource_id=scoped_id):
            await self._record_security_event(actor, operation, "denied")
            raise AuthorizationDenied("Permission denied")
        forwarded = dict(payload or {})
        # URL path scope is authoritative for project/task/member IDs.
        if "project_id" in params:
            forwarded["project_id"] = params["project_id"]
        for key in ("benefit_id", "measurement_id"):
            if key in params:
                forwarded[key] = params[key]
        if operation.startswith("teams.member.") and "employee_id" in params:
            forwarded["employee_id"] = params["employee_id"]
        # These route families are project-linked facades. When the host has
        # wired the owning service, delegate instead of duplicating its records.
        target = None
        if operation.startswith("projects.documents."):
            target = "documents"
        elif operation.startswith("projects.materials."):
            target = "inventory"
        elif operation.startswith("projects.cost_entries."):
            target = "finance"
        elif operation == "tasks.attachments.create":
            target = "documents"
        if operation == "projects.roi.read":
            result = await self.backend.execute(operation, actor=actor, tenant_id=tenant_id,
                resource_id=scoped_id, payload=forwarded, query=query)
            investment = result.get("local_investment", 0)
            currency = result.get("currency")
            source = "in_memory_cost_entries"
            if self.integrations is not None:
                finance = await self.integrations.dispatch("finance", "project_costing.summary.read",
                    actor=actor, tenant_id=tenant_id, payload={"project_id": scoped_id})
                if isinstance(finance, dict) and isinstance(finance.get("item"), dict):
                    finance = finance["item"]
                if not isinstance(finance, dict) or "total_investment" not in finance:
                    from fastapi import HTTPException
                    raise HTTPException(502, "Finance integration must return total_investment")
                investment = finance["total_investment"]
                currency = finance.get("currency", currency)
                source = "finance"
            return self._calculate_roi(result, investment, currency, source)
        if operation.startswith("projects.documents."):
            await self.backend.execute("projects.read", actor=actor, tenant_id=tenant_id,
                resource_id=scoped_id, payload={}, query={})
        elif operation == "tasks.attachments.create":
            await self.backend.execute("tasks.read", actor=actor, tenant_id=tenant_id,
                resource_id=scoped_id, payload={}, query={})
        if target and self.integrations is not None:
            owner_payload = dict(forwarded)
            if operation == "tasks.attachments.create":
                owner_payload["task_id"] = scoped_id
            else:
                owner_payload["project_id"] = scoped_id
            return await self.integrations.dispatch(target, operation, actor=actor,
                tenant_id=tenant_id, payload=owner_payload)
        return await self.backend.execute(operation, actor=actor, tenant_id=tenant_id,
            resource_id=scoped_id, payload=forwarded, query=query)

    async def _record_security_event(self, actor: SettingsActor | None,
                                     operation: str, outcome: str) -> None:
        emit = getattr(self.audit, "emit", None)
        if emit is not None:
            await emit(event_type=f"security.{outcome}", module="projects",
                operation=operation, outcome=outcome,
                actor_id=actor.subject_id if actor else None,
                tenant_id=actor.tenant_id if actor else None)
            return
        await self.audit.record_security_event(actor=actor, operation=operation, outcome=outcome)


    async def handoff(self, target_module: str, operation: str, *, actor: SettingsActor,
                      payload: JsonObject) -> Any:
        """Explicit host-to-host handoff; does not add a public alias route."""
        if self.integrations is None:
            raise RuntimeError(f"{target_module} integration is not configured")
        if not actor.tenant_id:
            await self._record_security_event(actor, operation, "denied")
            raise AuthorizationDenied("A tenant context is required")
        if contains_client_tenant_id(payload):
            await self._record_security_event(actor, operation, "denied")
            raise ValueError("tenant_id is derived from the authenticated context")
        if not await self.policy.authorize(actor, operation, tenant_id=actor.tenant_id,
                                           resource_id=payload.get("project_id")):
            await self._record_security_event(actor, operation, "denied")
            raise AuthorizationDenied("Permission denied")
        tracker = getattr(self.audit, "track", None)
        if tracker is None:
            return await self.integrations.dispatch(target_module, operation, actor=actor,
                tenant_id=actor.tenant_id, payload=payload)
        async with tracker(module="projects", operation=f"handoff.{target_module}.{operation}",
                actor_id=actor.subject_id, tenant_id=actor.tenant_id,
                entity_id=payload.get("project_id"), metadata={"target_module": target_module}):
            return await self.integrations.dispatch(target_module, operation, actor=actor,
                tenant_id=actor.tenant_id, payload=payload)
