from __future__ import annotations

from uuid import UUID

from fastapi import HTTPException, Request

from app.modules.auth.models import User
from app.modules.settings.dependencies import resolve_permission
from app.modules.settings.scopes import ResourceScope, active_membership

from .catalog import permission_key
from .contracts import SettingsActor
from .service import ProjectsService


class HostProjectsPolicy:
    def __init__(self, request: Request, user: User):
        self.request, self.user = request, user

    async def authorize(self, actor: SettingsActor, operation: str, *, tenant_id: str,
                        resource_id: str | None = None) -> bool:
        if self.user.tenant_id is None or str(self.user.tenant_id) != tenant_id:
            return False
        feature, action = permission_key(operation)
        access = resolve_permission(self.request, self.user, ("projects", feature, action))
        access.require(ResourceScope(tenant_id=self.user.tenant_id))
        return True


class HostProjectsIntegrations:
    """Dispatch only the Planning-to-Projects handoff; absent owners fail closed."""

    def __init__(self, request: Request, user: User):
        self.request, self.user = request, user

    def is_configured(self, module: str) -> bool:
        return module == "projects"

    async def dispatch(self, target_module: str, operation: str, *, actor: SettingsActor,
                       tenant_id: str, payload: dict):
        if target_module == "projects" and operation == "projects.create":
            if self.user.tenant_id is None or str(self.user.tenant_id) != tenant_id:
                raise HTTPException(403, "Tenant access denied")
            try:
                result = await create_projects_service(self.request, self.user).execute(
                    operation, actor=actor, payload=payload,
                )
            except HTTPException as exc:
                self._record_handoff(actor, "failure", exc.status_code)
                raise
            except Exception:
                self._record_handoff(actor, "failure", 500)
                raise
            item = result.get("item") if isinstance(result, dict) else None
            self._record_handoff(actor, "success", 201,
                                 item.get("id") if isinstance(item, dict) else None)
            return result
        if target_module in {"documents", "inventory", "finance", "resources", "crm", "sales", "service"}:
            raise HTTPException(503, f"{target_module.title()} integration is not configured")
        raise HTTPException(503, "Requested Projects integration is not configured")

    def _record_handoff(self, actor: SettingsActor, outcome: str, status_code: int,
                        project_id: str | None = None) -> None:
        request = self.request
        request.app.state.audit_service.record(
            action="projects.create", outcome=outcome,
            actor_id=UUID(actor.subject_id), tenant_id=UUID(actor.tenant_id),
            module="projects", feature="projects", resource_type="project",
            resource_id=UUID(project_id) if project_id else None,
            metadata={"http_status": status_code},
        )


class HostProjectsAudit:
    """Security denials are recorded once by the HTTP adapter with a safe status."""

    async def record_security_event(self, *, actor: SettingsActor | None,
                                    operation: str, outcome: str) -> None:
        return None


def create_projects_service(request: Request, user: User) -> ProjectsService:
    return ProjectsService(
        backend=request.app.state.projects_repository,
        policy=HostProjectsPolicy(request, user),
        audit=HostProjectsAudit(),
        integrations=HostProjectsIntegrations(request, user),
    )


def validate_employee_references(request: Request, user: User, operation: str,
                                 payload: dict, path_params: dict[str, str]) -> None:
    """Validate assignment targets against the existing tenant HR directory."""
    employee_ids: list[str] = []
    team_ids: list[str] = []

    if operation == "projects.create" and payload.get("manager_employee_id"):
        employee_ids.append(payload["manager_employee_id"])
    if operation == "projects.manager.update":
        employee_ids.append(payload.get("manager_employee_id"))
    if operation == "teams.assign":
        values = payload.get("employee_ids")
        employee_ids.extend(values if isinstance(values, list) else [payload.get("employee_id")])
        assignments = payload.get("team_assignments")
        if isinstance(assignments, dict):
            team_ids.extend(value.get("team_id") for value in assignments.values()
                            if isinstance(value, dict) and value.get("team_id"))
        if payload.get("team_id"):
            team_ids.append(payload["team_id"])
    if operation == "teams.lead.update":
        employee_ids.append(payload.get("employee_id") or payload.get("team_lead_employee_id"))
    if operation == "teams.member.role.update":
        employee_ids.append(path_params.get("employee_id"))
    if operation in {"tasks.create", "tasks.update"}:
        if payload.get("employee_id"):
            employee_ids.append(payload["employee_id"])
        if isinstance(payload.get("assignee_ids"), list):
            employee_ids.extend(payload["assignee_ids"])
    if operation == "tasks.assignees.create":
        values = payload.get("employee_ids")
        employee_ids.extend(values if isinstance(values, list) else [payload.get("employee_id")])
    if operation == "tasks.work_logs.create":
        employee_ids.append(payload.get("employee_id"))
    if operation == "teams.employee_projects.list":
        # Historical project membership can remain visible for an existing,
        # inactive HR employee; a missing or cross-tenant identity fails closed.
        employee_ids.append(path_params.get("employee_id"))

    employee_ids = [value for value in employee_ids if value is not None]
    if not employee_ids and not team_ids:
        return
    if user.tenant_id is None:
        raise HTTPException(403, "Tenant access required")
    directory = request.app.state.settings_service.hr
    if directory is None:
        raise HTTPException(503, "HR directory is unavailable")

    for value in employee_ids:
        try:
            employee_id = UUID(str(value))
        except (TypeError, ValueError) as exc:
            raise HTTPException(422, "Employee references must be valid HR employee UUIDs") from exc
        membership = directory.get_membership(user.tenant_id, employee_id)
        if membership is None or membership.tenant_id != user.tenant_id or membership.employee_id != employee_id:
            raise HTTPException(404, "HR employee not found")
        if operation != "teams.employee_projects.list" and not membership.active:
            raise HTTPException(422, "Assigned employees must be active in this company")

    for value in team_ids:
        try:
            team_id = UUID(str(value))
        except (TypeError, ValueError) as exc:
            raise HTTPException(422, "Team references must be valid HR team UUIDs") from exc
        team = directory.get_team(user.tenant_id, team_id)
        if team is None or team.tenant_id != user.tenant_id or team.team_id != team_id or not team.active:
            raise HTTPException(422, "Assigned teams must be active in this company")
