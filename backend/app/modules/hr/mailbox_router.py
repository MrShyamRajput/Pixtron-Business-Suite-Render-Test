from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, SecretStr

from app.modules.hr.dependencies import Actor, HRMutationRoute, hr_operation
from app.modules.hr.errors import HRNotFound
from app.modules.hr.service import HRService
from app.modules.subscriptions.dependencies import get_allowed_modules
from app.shared.email_service import EmailDeliveryError


router = APIRouter(route_class=HRMutationRoute, tags=["HR Mailbox Verification"])


class MailboxConfirmation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: SecretStr = Field(min_length=1, max_length=256)


def require_hr_entitlement(request, actor):
    if not any(module.code == "hr" for module in get_allowed_modules(
        request, actor, request.app.state.subscription_service,
    )):
        raise HTTPException(403, "Module not included in company subscription")


@router.post("/employees/{employee_id}/mailbox-verification", status_code=202)
@hr_operation
def send_mailbox_verification(employee_id: UUID, request: Request, actor: Actor):
    service = HRService(request, actor)
    service.settings.require_employee_onboarding(actor)
    require_hr_entitlement(request, actor)
    employee = service.repository.get_employee(employee_id)
    if employee is None or employee.archived:
        raise HRNotFound("Employee not found")
    try:
        request.app.state.mailbox_verification.send(service.tenant_id, employee_id)
    except EmailDeliveryError:
        raise HTTPException(503, "Verification delivery unavailable. Retry this operation.") from None
    return {"success": True}


@router.post("/hr/mailbox-verification/confirm")
@hr_operation
def confirm_mailbox_verification(body: MailboxConfirmation, request: Request):
    state = request.app.state

    def tenant_eligible(tenant_id):
        if not state.company_service.allows_access(tenant_id):
            return False
        company = state.company_service.get(tenant_id)
        return any(module.code == "hr" for module in state.subscription_service.allowed_modules(company.subscription.plan_id))

    tenant_id, employee_id = state.mailbox_verification.confirm(
        body.token.get_secret_value(), request.client.host if request.client else None, tenant_eligible,
    )
    request.state.audit_tenant_id = tenant_id
    request.state.audit_target_id = employee_id
    return {"success": True}


@router.delete("/employees/{employee_id}/mailbox-verification")
@hr_operation
def withdraw_mailbox_verification(employee_id: UUID, request: Request, actor: Actor):
    service = HRService(request, actor)
    if not actor.has_role("company_admin"):
        raise HTTPException(403, "Company administrator required")
    service.settings.require_employee_onboarding(actor)
    require_hr_entitlement(request, actor)
    if service.repository.get_employee(employee_id) is None:
        raise HRNotFound("Employee not found")
    mailbox = request.app.state.mailbox_verification
    if mailbox.is_protected(service.tenant_id, employee_id):
        raise HTTPException(403, "Protected accounts require a separate recovery workflow")
    mailbox.clear(service.tenant_id, employee_id)
    service.settings.employee_deactivated(service.tenant_id, employee_id, reason="mailbox_verification_withdrawn")
    return {"success": True}

