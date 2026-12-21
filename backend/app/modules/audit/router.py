from collections.abc import Callable
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from app.modules.audit.schemas import AuditPage, AuditQuery
from app.modules.audit.service import AuditEvent
from app.modules.auth.api_security import AuthRoute
from app.modules.auth.coordination import coordinate_auth
from app.modules.auth.dependencies import get_current_user
from app.modules.auth.enums import UserRole, UserStatus
from app.modules.auth.models import User
from app.modules.settings.dependencies import resolve_permission
from app.modules.settings.scopes import ResourceScope
from app.modules.subscriptions.dependencies import get_allowed_modules


AUDIT_PERMISSION = ("audit", "event", "read")
CORE_MODULES = frozenset({"auth", "company", "settings", "subscription", "audit"})


class AuditReadRoute(AuthRoute):
    def record_failure(self, request: Request):
        actor = getattr(request.state, "audit_actor", None)
        request.app.state.audit_service.record(
            action="audit.list_events", feature="event", outcome="failure",
            actor_id=actor.id if actor else None,
            tenant_id=actor.tenant_id if actor else None,
        )


router = APIRouter(prefix="/audit", tags=["Audit"], route_class=AuditReadRoute)


def audit_visibility(
    request: Request, actor: User, criteria: AuditQuery,
) -> Callable[[AuditEvent], bool]:
    tenant = actor.tenant_id
    if tenant is None and actor.has_role(UserRole.SUPER_ADMIN):
        return lambda event: True
    if tenant is None or criteria.visibility == "platform" or (
        criteria.tenant_id is not None and criteria.tenant_id != tenant
    ):
        raise HTTPException(403, "Audit access denied")
    if actor.has_role(UserRole.COMPANY_ADMIN):
        return lambda event: event.tenant_id == tenant

    scopes = resolve_permission(request, actor, AUDIT_PERMISSION)
    eligible_modules = CORE_MODULES | {
        module.code for module in get_allowed_modules(request, actor, request.app.state.subscription_service)
    }
    users = request.app.state.user_repository

    def allowed(event: AuditEvent) -> bool:
        if event.tenant_id != tenant or event.module not in eligible_modules:
            return False
        event_actor = users.get_by_id(event.actor_id, tenant) if event.actor_id is not None else None
        employee_id = (
            event_actor.employee_id if event_actor is not None and event_actor.status == UserStatus.ACTIVE else None
        )
        return scopes.allows(ResourceScope(
            tenant_id=tenant, owner_user_id=event_actor.id if event_actor is not None else None,
            employee_id=employee_id,
        ))

    return allowed


@router.get("/events", response_model=AuditPage)
@coordinate_auth
def list_events(
    request: Request, criteria: Annotated[AuditQuery, Query()],
    actor: User = Depends(get_current_user),
):
    events, total = request.app.state.audit_service.query(criteria, audit_visibility(request, actor, criteria))
    return {"success": True, "data": events, "total": total, "limit": criteria.limit, "offset": criteria.offset}
