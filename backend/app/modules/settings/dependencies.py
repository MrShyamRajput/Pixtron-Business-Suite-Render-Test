from collections.abc import Callable

from fastapi import Depends, HTTPException, Request

from app.modules.auth.coordination import coordinate_auth
from app.modules.auth.dependencies import get_current_user
from app.modules.auth.models import User
from app.modules.settings.scopes import ScopeAccess
from app.modules.settings.services import SettingsService
from app.modules.subscriptions.dependencies import get_allowed_modules


def resolve_permission(request: Request, user: User, key: tuple[str, str, str]) -> ScopeAccess:
    service: SettingsService = request.app.state.settings_service
    definition = service.permissions.get(key)
    if user.tenant_id is None or definition is None or definition.platform:
        raise HTTPException(403, "Permission denied")
    scopes = frozenset(
        scope for permission_id, scope in service.grant_pairs(user.tenant_id, user.role_codes)
        if permission_id == definition.id and scope is not None
    )
    if not scopes:
        raise HTTPException(403, "Permission denied")
    if definition.requires_module:
        modules = get_allowed_modules(request, user, request.app.state.subscription_service)
        if not any(entitlement.code == definition.module for entitlement in modules):
            raise HTTPException(403, "Module not included in company subscription")
    return ScopeAccess(user, scopes, service.hr)


def require_permission(module: str, feature: str, action: str) -> Callable[..., ScopeAccess]:
    key = (module.strip().casefold(), feature.strip().casefold(), action.strip().casefold())

    @coordinate_auth
    def authorize(request: Request, user: User = Depends(get_current_user)) -> ScopeAccess:
        return resolve_permission(request, user, key)

    return authorize
