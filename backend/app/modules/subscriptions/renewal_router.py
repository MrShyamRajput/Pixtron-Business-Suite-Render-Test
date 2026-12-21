from dataclasses import asdict
from datetime import UTC, date, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict

from app.modules.auth.coordination import coordinate_auth
from app.modules.auth.dependencies import get_current_or_renewal_user, get_current_user, require_super_admin
from app.modules.auth.enums import UserRole
from app.modules.auth.models import User
from app.modules.subscriptions.models import RenewalRequest, RenewalStatus
from app.modules.subscriptions.repositories import RenewalConflict
from app.modules.subscriptions.schemas import PlanResponse
from app.modules.tenants.audit import CompanyAuditRoute


class RenewalAuditRoute(CompanyAuditRoute):
    audit_namespace = "subscription"
    target_param = "request_id"
    target_is_tenant = False
    resource_type = "renewal_request"
    audit_features = dict.fromkeys((
        "submit_renewal", "list_company_renewals", "get_company_renewal",
        "list_renewals", "get_renewal", "approve_renewal", "reject_renewal",
    ), "renewal")


router = APIRouter(prefix="/subscriptions", tags=["Subscription Reporting"])
renewals = APIRouter(route_class=RenewalAuditRoute)
platform = APIRouter(prefix="/renewal-requests", dependencies=[Depends(require_super_admin)],
                     route_class=RenewalAuditRoute)
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]


class ApprovalInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    start_date: date
    expiry_date: date


def _company_admin(user: User) -> User:
    if user.tenant_id is None or not user.has_role(UserRole.COMPANY_ADMIN):
        raise HTTPException(403, "Access denied")
    return user


def _require_reporting_admin(user: User = Depends(get_current_user)) -> User:
    return _company_admin(user)


def _require_renewal_admin(user: User = Depends(get_current_or_renewal_user)) -> User:
    return _company_admin(user)


ReportingAdmin = Annotated[User, Depends(_require_reporting_admin)]
RenewalAdmin = Annotated[User, Depends(_require_renewal_admin)]


@router.get("/me")
@coordinate_auth
def subscription_summary(request: Request, actor: RenewalAdmin):
    state = request.app.state
    assignment = state.company_service.get(actor.tenant_id).subscription
    plan = state.subscription_service.plans.get(assignment.plan_id)
    if plan is None:
        raise HTTPException(404, "Subscription plan not found")
    today = datetime.now(UTC).date()
    modules = state.subscription_service.modules.get_many(plan.module_ids)
    status = "expired" if assignment.expiry_date < today else "valid"
    return {"success": True, "data": {
        "plan": PlanResponse.model_validate(plan),
        "start_date": assignment.start_date,
        "expiry_date": assignment.expiry_date,
        "status": status,
        "remaining_days": max(0, (assignment.expiry_date - today).days + 1),
        "configured_modules": modules,
        "enabled_modules": modules if status == "valid" else [],
    }}


@router.get("/me/usage")
@coordinate_auth
def subscription_usage(request: Request, actor: ReportingAdmin):
    state = request.app.state
    tenant = actor.tenant_id
    assignment = state.company_service.get(tenant).subscription
    idle = state.security_policies.effective(tenant).session_idle_minutes
    sessions = state.session_repository.list_active(tenant, idle)
    return {"success": True, "data": {
        "as_of": datetime.now(UTC),
        "login_accounts_by_status": state.user_repository.count_by_status(tenant),
        "active_sessions": len(sessions),
        "users_with_active_sessions": len({session.user_id for session in sessions}),
        "configured_module_count": len(state.subscription_service.allowed_modules(assignment.plan_id)),
    }}


@router.get("/me/billing-history")
@coordinate_auth
def billing_history(request: Request, actor: ReportingAdmin):
    return {"success": True, "data": {"records": [], "source_status": "unavailable"}}


def _renewal_operation(operation, *args):
    try:
        return operation(*args)
    except RenewalConflict as error:
        raise HTTPException(409, str(error)) from None
    except LookupError as error:
        raise HTTPException(404, str(error)) from None
    except ValueError as error:
        raise HTTPException(422, str(error)) from None


def _renewal_data(record: RenewalRequest) -> dict:
    data = asdict(record)
    del data["assignment_revision"]
    return data


def _page(records, status, offset, limit):
    records = [record for record in records if status is None or record.status == status]
    records.sort(key=lambda record: (record.requested_at, record.id), reverse=True)
    return {
        "success": True, "data": [_renewal_data(record) for record in records[offset:offset + limit]],
        "total": len(records), "offset": offset, "limit": limit,
    }


@renewals.post("/me/renewal-requests", status_code=201)
@coordinate_auth
def submit_renewal(request: Request, actor: RenewalAdmin):
    record = _renewal_operation(request.app.state.renewal_service.submit, actor.tenant_id, actor.id)
    request.state.audit_target_id = record.id
    return {"success": True, "data": _renewal_data(record)}


@renewals.get("/me/renewal-requests")
@coordinate_auth
def list_company_renewals(
    request: Request, actor: RenewalAdmin, status: RenewalStatus | None = None,
    offset: Offset = 0, limit: Limit = 50,
):
    return _page(request.app.state.renewal_service.requests.list(actor.tenant_id), status, offset, limit)


@renewals.get("/me/renewal-requests/{request_id}")
@coordinate_auth
def get_company_renewal(request_id: UUID, request: Request, actor: RenewalAdmin):
    record = _renewal_operation(request.app.state.renewal_service.requests.get, request_id, actor.tenant_id)
    return {"success": True, "data": _renewal_data(record)}


@platform.get("")
@coordinate_auth
def list_renewals(
    request: Request, tenant_id: UUID | None = None, status: RenewalStatus | None = None,
    offset: Offset = 0, limit: Limit = 50,
):
    return _page(request.app.state.renewal_service.requests.list(tenant_id), status, offset, limit)


def _platform_record(request: Request, request_id: UUID) -> RenewalRequest:
    record = _renewal_operation(request.app.state.renewal_service.requests.get, request_id)
    request.state.audit_tenant_id = record.tenant_id
    return record


@platform.get("/{request_id}")
@coordinate_auth
def get_renewal(request_id: UUID, request: Request):
    return {"success": True, "data": _renewal_data(_platform_record(request, request_id))}


@platform.post("/{request_id}/approve")
@coordinate_auth
def approve_renewal(request_id: UUID, request: Request, body: ApprovalInput):
    _platform_record(request, request_id)
    decision = _renewal_operation(
        request.app.state.renewal_service.approve, request_id, request.state.audit_actor.id,
        body.start_date, body.expiry_date,
    )
    return {"success": True, "data": _renewal_data(decision)}


@platform.post("/{request_id}/reject")
@coordinate_auth
def reject_renewal(request_id: UUID, request: Request):
    _platform_record(request, request_id)
    decision = _renewal_operation(
        request.app.state.renewal_service.reject, request_id, request.state.audit_actor.id,
    )
    return {"success": True, "data": _renewal_data(decision)}


router.include_router(renewals)
router.include_router(platform)
