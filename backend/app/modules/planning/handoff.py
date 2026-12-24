from __future__ import annotations

from fastapi import HTTPException, Request

from app.modules.auth.models import User
from app.modules.subscriptions.dependencies import get_allowed_modules
from .contracts import SettingsActor


async def on_crm_opportunity_stage(request: Request, user: User, opportunity) -> bool:
    """Create a tenant-scoped Planning record from a saved CRM Closed Won record."""
    if opportunity.stage.value != "Closed Won":
        return False
    modules = get_allowed_modules(request, user, request.app.state.subscription_service)
    if not any(module.code == "planning" for module in modules):
        return False
    actor = SettingsActor(subject_id=str(user.id), tenant_id=str(user.tenant_id))
    body = {
        "opportunity_id": opportunity.opportunityCode,
        "source_opportunity_id": str(opportunity.id),
        "stage": opportunity.stage.value,
        "opportunity_name": opportunity.opportunityName,
        "account_name": opportunity.accountName,
        "amount": opportunity.amount,
        "close_date": opportunity.closeDate.isoformat(),
        "assigned_to": opportunity.assignedTo,
    }
    result = await request.app.state.planning_repository.execute(
        "planning.opportunities.stage_event", actor=actor, tenant_id=str(user.tenant_id),
        payload=body, query={},
    )
    if not isinstance(result, dict) or result.get("accepted") is not True:
        raise HTTPException(502, "Planning did not accept the Closed Won opportunity")
    request.app.state.audit_service.record(
        action="planning.opportunity_handoff", outcome="success", actor_id=user.id,
        tenant_id=user.tenant_id, module="planning", feature="opportunities",
        resource_type="planning_plan", metadata={"http_status": 201},
    )
    return True
