from __future__ import annotations

import json
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request

from app.modules.auth.dependencies import get_current_user
from app.modules.auth.models import User
from app.modules.settings.dependencies import resolve_permission
from app.modules.settings.scopes import ResourceScope

from .contracts import AuthenticationRequired, AuthorizationDenied, SettingsActor
from .host import HostProjectsPolicy, create_projects_service, validate_employee_references
from .service import ProjectsService

from .routes import ROUTES


def _resource_type(operation: str) -> str:
    if operation.startswith("tasks."):
        return "task"
    if operation.startswith("teams."):
        return "employee" if operation == "teams.employee_projects.list" else "project_team"
    if operation.startswith("projects."):
        return "project"
    return "project_record"


def _uuid_or_none(value) -> UUID | None:
    try:
        return UUID(str(value)) if value is not None else None
    except (TypeError, ValueError):
        return None


def _audit(request: Request, user: User, operation: str, outcome: str,
           status_code: int, resource_id: UUID | None) -> None:
    request.app.state.audit_service.record(
        action=operation, outcome=outcome, actor_id=user.id, tenant_id=user.tenant_id,
        module="projects", feature=operation.split(".")[0],
        resource_type=_resource_type(operation), resource_id=resource_id,
        metadata={"http_status": status_code},
    )


def create_projects_router() -> APIRouter:
    router = APIRouter(tags=["Projects"])

    def make_endpoint(operation: str, resource_param: str | None):
        async def endpoint(request: Request,
                           user: User = Depends(get_current_user)):
            status_code = 500
            actor = SettingsActor(str(user.id), str(user.tenant_id)) if user.tenant_id else None
            payload = None
            resource_id = _uuid_or_none(request.path_params.get(resource_param)) if resource_param else None
            try:
                if actor is None:
                    raise HTTPException(403, "Company account required")

                if request.method in {"POST", "PATCH", "PUT"}:
                    raw = await request.body()
                    if raw:
                        try:
                            payload = json.loads(raw)
                        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                            raise HTTPException(422, "Request body must be valid JSON") from exc
                        if not isinstance(payload, dict):
                            raise HTTPException(422, "Request body must be a JSON object")

                # Authorize before consulting HR for assignment or employee-profile data.
                policy = HostProjectsPolicy(request, user)
                await policy.authorize(actor, operation, tenant_id=actor.tenant_id,
                                        resource_id=str(resource_id) if resource_id else None)
                validate_employee_references(request, user, operation, payload or {},
                                             dict(request.path_params))

                service: ProjectsService = create_projects_service(request, user)
                created = operation.endswith(".create") or operation == "projects.create"
                status_code = 201 if created else 200
                result = await service.execute(
                    operation, actor=actor,
                    resource_id=str(resource_id) if resource_id else None,
                    payload=payload, query=dict(request.query_params),
                    path_params=dict(request.path_params),
                )
                if resource_id is None and isinstance(result, dict):
                    item = result.get("item")
                    if isinstance(item, dict):
                        resource_id = _uuid_or_none(item.get("id"))
                _audit(request, user, operation, "success", status_code, resource_id)
                return result
            except AuthenticationRequired as exc:
                status_code = 401
                raise HTTPException(401, str(exc)) from exc
            except AuthorizationDenied as exc:
                status_code = 403
                raise HTTPException(403, str(exc)) from exc
            except HTTPException as exc:
                status_code = exc.status_code
                raise
            except ValueError as exc:
                status_code = 422
                raise HTTPException(422, str(exc)) from exc
            finally:
                if status_code >= 400:
                    _audit(request, user, operation, "failure", status_code, resource_id)

        endpoint.__name__ = operation.replace(".", "_")
        return endpoint

    for method, path, operation, resource_param in ROUTES:
        route_path = path.removeprefix("/api/v1")
        created = operation.endswith(".create") or operation == "projects.create"
        router.add_api_route(route_path, make_endpoint(operation, resource_param),
                             methods=[method], name=operation,
                             status_code=201 if created else 200)
    return router
