from collections.abc import Callable

from fastapi import Depends, HTTPException, Request

from app.modules.auth.dependencies import get_current_user
from app.modules.auth.models import User
from app.modules.subscriptions.models import CatalogModule
from app.modules.subscriptions.services import SubscriptionService


def get_subscription_service(request: Request) -> SubscriptionService:
    return request.app.state.subscription_service


def get_allowed_modules(
    request: Request,
    user: User = Depends(get_current_user),
    subscriptions: SubscriptionService = Depends(get_subscription_service),
) -> list[CatalogModule]:
    if user.tenant_id is None:
        raise HTTPException(403, "Company account required")
    company = request.app.state.company_service.get(user.tenant_id)
    return subscriptions.allowed_modules(company.subscription.plan_id)


def require_module_access(module_code: str) -> Callable[..., None]:
    code = module_code.strip().casefold()

    def check_module(
        modules: list[CatalogModule] = Depends(get_allowed_modules),
    ) -> None:
        if not any(module.code == code for module in modules):
            raise HTTPException(403, "Module not included in company subscription")

    return check_module
