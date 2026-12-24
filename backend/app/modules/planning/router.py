from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request

from app.modules.auth.dependencies import get_current_user
from app.modules.auth.models import User
from app.modules.settings.dependencies import resolve_permission
from app.modules.settings.scopes import ResourceScope
from .catalog import PLANNING_ACTIONS
from .contracts import AuthorizationDenied, SettingsActor
from .repository import InMemoryPlanningBackend
from .service import PlanningService


class HostPlanningPolicy:
    def __init__(self, request: Request, user: User) -> None:
        self.request, self.user = request, user

    async def authorize(self, actor: SettingsActor, operation: str, *, tenant_id: str,
                        resource_id: str | None = None) -> bool:
        parts = operation.split(".")
        if len(parts) != 3 or parts[0] != "planning" or (parts[1], parts[2]) not in PLANNING_ACTIONS:
            return False
        if self.user.tenant_id is None or str(self.user.tenant_id) != tenant_id:
            return False
        access = resolve_permission(self.request, self.user, ("planning", parts[1], parts[2]))
        access.require(ResourceScope(tenant_id=self.user.tenant_id))
        return True


class HostPlanningAudit:
    def __init__(self, request: Request) -> None:
        self.request = request

    async def record_security_event(self, *, actor: SettingsActor | None,
                                    operation: str, outcome: str) -> None:
        parts = operation.split(".")
        feature = parts[1] if len(parts) == 3 else "authorization"
        self.request.app.state.audit_service.record(
            action="planning.authorization.denied", outcome="failure",
            actor_id=UUID(actor.subject_id) if actor else None,
            tenant_id=UUID(actor.tenant_id) if actor else None,
            module="planning", feature=feature, resource_type="planning_record",
        )


def _resource_id(params: dict[str, str]) -> str | None:
    for key in ("plan_id", "requirement_id", "work_item_id"):
        if params.get(key):
            return params[key]
    return None


def create_planning_router() -> APIRouter:
    router = APIRouter(tags=["Planning"])
    from .hardware_components.router import ROUTE_ENTRIES as hardware
    from .plans.router import ROUTE_ENTRIES as plans
    from .customization.router import ROUTE_ENTRIES as customization
    from .requirements.router import ROUTE_ENTRIES as requirements
    from .schedule.router import ROUTE_ENTRIES as schedule
    from .work_items.router import ROUTE_ENTRIES as work_items
    from app.modules.projects.host import HostProjectsIntegrations

    routes = (*hardware, *plans, *customization, *requirements, *schedule, *work_items)
    enabled = {"planning.hardware_components.list", "planning.hardware_components.create",
               "planning.plans.list", "planning.plans.read", "planning.plans.update",
               "planning.plans.complete",
               "planning.customization.read", "planning.customization.update",
               "planning.requirements.list", "planning.requirements.create", "planning.requirements.read",
               "planning.requirements.update", "planning.requirements.archive",
               "planning.schedule.read", "planning.schedule.upsert",
               "planning.work_items.list", "planning.work_items.create", "planning.work_items.read",
               "planning.work_items.update"}

    def endpoint_for(operation: str, resource_param: str | None):
        async def endpoint(request: Request, user: User = Depends(get_current_user)) -> Any:
            if user.tenant_id is None:
                raise HTTPException(403, "Tenant access required")
            actor = SettingsActor(subject_id=str(user.id), tenant_id=str(user.tenant_id))
            service = PlanningService(
                backend=request.app.state.planning_repository,
                policy=HostPlanningPolicy(request, user),
                audit=HostPlanningAudit(request),
                integrations=HostProjectsIntegrations(request, user),
                employee_directory=request.app.state.settings_service.hr,
            )
            payload = None
            if request.method in {"POST", "PATCH", "PUT"}:
                raw = await request.body()
                if raw:
                    payload = await request.json()
                    if not isinstance(payload, dict):
                        raise HTTPException(422, "Request body must be a JSON object")
            resource_id = request.path_params.get(resource_param) if resource_param else None
            try:
                result = await service.execute(
                    operation, actor=actor, resource_id=resource_id, payload=payload,
                    query=dict(request.query_params), path_params=dict(request.path_params),
                    idempotency_key=request.headers.get("Idempotency-Key"),
                )
            except AuthorizationDenied as exc:
                raise HTTPException(403, "Permission denied") from exc
            except HTTPException as exc:
                request.app.state.audit_service.record(
                    action=operation, outcome="failure", actor_id=user.id, tenant_id=user.tenant_id,
                    module="planning", feature=operation.split(".")[1],
                    resource_type="planning_record", resource_id=None,
                    metadata={"http_status": exc.status_code},
                )
                raise
            except ValueError as exc:
                raise HTTPException(422, str(exc)) from exc
            event_id = None
            for key in ("plan_id", "requirement_id", "work_item_id"):
                value = request.path_params.get(key)
                if value:
                    try:
                        event_id = UUID(value)
                    except ValueError:
                        pass
                    break
            request.app.state.audit_service.record(
                action=operation, outcome="success", actor_id=user.id, tenant_id=user.tenant_id,
                module="planning", feature=operation.split(".")[1],
                resource_type="planning_record", resource_id=event_id,
                metadata={"http_status": 200},
            )
            return result
        endpoint.__name__ = operation.replace(".", "_")
        return endpoint

    for _, (method, path, operation, resource_param) in sorted(routes):
        if operation not in enabled:
            continue
        route_path = path.removeprefix("/api/v1")
        router.add_api_route(route_path, endpoint_for(operation, resource_param), methods=[method], name=operation)
    return router
