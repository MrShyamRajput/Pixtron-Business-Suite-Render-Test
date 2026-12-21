from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request

from app.modules.auth.dependencies import require_super_admin
from app.modules.subscriptions.dependencies import get_allowed_modules, get_subscription_service
from app.modules.subscriptions.models import CatalogModule
from app.modules.subscriptions.repositories import DuplicateModuleError
from app.modules.subscriptions.schemas import ModuleCreate, PlanCreate, PlanResponse, PlanUpdate
from app.modules.subscriptions.services import SubscriptionService
from app.modules.tenants.audit import CompanyAuditRoute


class SubscriptionPlanAuditRoute(CompanyAuditRoute):
    audit_namespace = "subscription"
    target_param = "plan_id"
    target_is_tenant = False
    resource_type = "subscription_plan"
    audit_features = dict.fromkeys(("create_subscription_plan", "update_subscription_plan", "list_subscription_plans"), "plan")


router = APIRouter()
plans = APIRouter(
    prefix="/subscription-plans",
    tags=["Subscription Plans"],
    dependencies=[Depends(require_super_admin)],
    route_class=SubscriptionPlanAuditRoute,
)
registry = APIRouter(
    prefix="/module-registry",
    tags=["Module Registry"],
    dependencies=[Depends(require_super_admin)],
)


@plans.post("", status_code=201)
def create_subscription_plan(
    body: PlanCreate, request: Request,
    service: SubscriptionService = Depends(get_subscription_service),
):
    try:
        plan = service.create_plan(**body.model_dump())
    except ValueError as error:
        raise HTTPException(422, str(error)) from None
    request.state.audit_target_id = plan.id
    return {"success": True, "data": PlanResponse.model_validate(plan)}


@plans.get("")
def list_subscription_plans(service: SubscriptionService = Depends(get_subscription_service)):
    return {"success": True, "data": [PlanResponse.model_validate(plan) for plan in service.list_plans()]}


@plans.patch("/{plan_id}")
def update_subscription_plan(
    plan_id: UUID, body: PlanUpdate, service: SubscriptionService = Depends(get_subscription_service),
):
    try:
        plan = service.update_plan(plan_id, **body.model_dump(exclude_unset=True))
    except LookupError:
        raise HTTPException(404, "Subscription plan not found") from None
    except ValueError as error:
        raise HTTPException(422, str(error)) from None
    return {"success": True, "data": PlanResponse.model_validate(plan)}


@registry.post("", status_code=201)
def register_module(
    body: ModuleCreate, service: SubscriptionService = Depends(get_subscription_service),
):
    try:
        module = service.create_module(body.code, body.name)
    except DuplicateModuleError as error:
        raise HTTPException(409, str(error)) from None
    return {"success": True, "data": module}


@registry.get("")
def list_registered_modules(service: SubscriptionService = Depends(get_subscription_service)):
    return {"success": True, "data": service.list_modules()}


@router.get("/subscriptions/me/modules", tags=["Subscription Entitlements"])
def list_company_modules(modules: list[CatalogModule] = Depends(get_allowed_modules)):
    return {"success": True, "data": modules}


router.include_router(plans)
router.include_router(registry)
