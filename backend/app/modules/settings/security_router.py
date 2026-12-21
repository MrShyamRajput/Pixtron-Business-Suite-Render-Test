from collections.abc import Callable
from datetime import timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, ConfigDict, StrictInt

from app.modules.auth.api_security import AuthRoute
from app.modules.auth.coordination import coordinate_auth
from app.modules.auth.dependencies import get_current_user
from app.modules.auth.enums import UserRole, UserStatus
from app.modules.auth.models import User
from app.modules.auth.sessions import AuthSession


class SecurityRoute(AuthRoute):
    def record_failure(self, request: Request):
        if request.method in {"PATCH", "DELETE"}:
            record_security_event(request, f"settings.{self.name}", "failure")


def record_security_event(request, action, outcome, resource_id=None):
    actor = getattr(request.state, "audit_actor", None)
    request.app.state.audit_service.record(
        action=action, outcome=outcome, actor_id=actor.id if actor else None,
        tenant_id=actor.tenant_id if actor else None,
        feature="security_policy" if request.method == "PATCH" else "session",
        resource_type="company_security_policy" if request.method == "PATCH" else "session",
        resource_id=resource_id,
    )


class SecurityPolicyPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    password_min_length: StrictInt | None = None
    session_idle_minutes: StrictInt | None = None
    session_max_hours: StrictInt | None = None


router = APIRouter(tags=["Security and Sessions"], route_class=SecurityRoute)
Actor = Annotated[User, Depends(get_current_user)]
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]


def require_company_admin(actor: Actor) -> User:
    if actor.tenant_id is None or not actor.has_role(UserRole.COMPANY_ADMIN):
        raise HTTPException(403, "Access denied")
    return actor


CompanyAdmin = Annotated[User, Depends(require_company_admin)]


@router.get("/settings/security-policy")
@coordinate_auth
def get_security_policy(request: Request, actor: Actor):
    return {"success": True, "data": request.app.state.security_policies.describe(actor.tenant_id)}


@router.patch("/settings/security-policy")
@coordinate_auth
def update_security_policy(request: Request, body: SecurityPolicyPatch, actor: CompanyAdmin):
    policies = request.app.state.security_policies
    try:
        policies.update(actor.tenant_id, body.model_dump(exclude_unset=True))
    except ValueError as error:
        raise HTTPException(422, str(error)) from None
    record_security_event(request, "settings.update_security_policy", "success", actor.tenant_id)
    return {"success": True, "data": policies.describe(actor.tenant_id)}


def ordinary_session(request: Request, session: AuthSession) -> bool:
    owner = request.app.state.user_repository.get_by_id(session.user_id, session.tenant_id)
    return owner is not None and owner.status == UserStatus.ACTIVE and owner.mfa_enabled and not (
        owner.has_role(UserRole.COMPANY_ADMIN) or owner.has_role(UserRole.SUPER_ADMIN)
    )


def page_sessions(
    request: Request, actor: User, allowed: Callable[[AuthSession], bool],
    offset: int, limit: int, user_id: UUID | None = None, *, include_owner: bool = False,
):
    idle = request.app.state.security_policies.effective(actor.tenant_id).session_idle_minutes
    sessions = request.app.state.session_repository.list_active(actor.tenant_id, idle)
    visible = [session for session in sessions if allowed(session)]
    results = [session for session in visible if user_id is None or session.user_id == user_id]
    results.sort(key=lambda session: (session.last_activity_at, session.management_id), reverse=True)
    current_session = request.state.auth_session[0]
    return {
        "success": True, "total": len(results), "offset": offset, "limit": limit,
        "data": [
            {
                "session_id": session.management_id,
                "created_at": session.created_at,
                "last_activity_at": session.last_activity_at,
                "expires_at": min(session.expires_at, session.last_activity_at + timedelta(minutes=idle)),
                "current": session.id == current_session,
            } | ({"user_id": session.user_id} if include_owner else {})
            for session in results[offset:offset + limit]
        ],
    }


def revoke_visible_session(
    request: Request, actor: User, management_id: UUID, allowed: Callable[[AuthSession], bool],
    reason: str, action: str,
):
    idle = request.app.state.security_policies.effective(actor.tenant_id).session_idle_minutes
    sessions = request.app.state.session_repository
    target = sessions.find_active(actor.tenant_id, management_id, idle)
    if target is None or not allowed(target) or not sessions.revoke(
        target.id, target.user_id, actor.tenant_id, reason,
    ):
        raise HTTPException(404, "Session not found")
    record_security_event(request, action, "success", target.management_id)
    return Response(status_code=204)


@router.get("/auth/sessions")
@coordinate_auth
def list_personal_sessions(request: Request, actor: Actor, limit: Limit = 50, offset: Offset = 0):
    return page_sessions(request, actor, lambda session: session.user_id == actor.id, offset, limit)


@router.delete("/auth/sessions/{session_id}", status_code=204)
@coordinate_auth
def revoke_personal_session(session_id: UUID, request: Request, actor: Actor):
    return revoke_visible_session(
        request, actor, session_id, lambda session: session.user_id == actor.id,
        "personal_session_revocation", "settings.revoke_personal_session",
    )


@router.get("/settings/sessions")
@coordinate_auth
def list_company_sessions(
    request: Request, actor: CompanyAdmin, limit: Limit = 50, offset: Offset = 0,
    user_id: UUID | None = None,
):
    return page_sessions(
        request, actor, lambda session: ordinary_session(request, session), offset, limit, user_id, include_owner=True,
    )


@router.delete("/settings/sessions/{session_id}", status_code=204)
@coordinate_auth
def revoke_company_session(session_id: UUID, request: Request, actor: CompanyAdmin):
    return revoke_visible_session(
        request, actor, session_id, lambda session: ordinary_session(request, session),
        "company_admin_session_revocation", "settings.revoke_company_session",
    )
