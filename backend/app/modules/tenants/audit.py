from uuid import UUID

from fastapi import HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.routing import APIRoute


class CompanyAuditRoute(APIRoute):
    audit_namespace = "company"
    target_param = "company_id"
    target_is_tenant = True
    resource_type = "company"
    audit_features = {
        "register_company": "registration", "list_companies": "directory",
        "get_company": "profile", "update_company": "profile",
        "assign_subscription": "subscription", "activate_company": "lifecycle",
        "deactivate_company": "lifecycle", "delete_company": "lifecycle",
        "resend_invitation": "invitation",
        "upload_company_logo": "logo", "get_company_logo": "logo", "remove_company_logo": "logo",
    }

    def get_route_handler(self):
        handle = super().get_route_handler()

        async def audited(request: Request):
            outcome = "failure"
            status = 500
            try:
                response = await handle(request)
                status = response.status_code
                if status < 400:
                    outcome = "success"
                return response
            except HTTPException as error:
                status = error.status_code
                raise
            except RequestValidationError:
                status = 422
                raise
            finally:
                actor = getattr(request.state, "audit_actor", None)
                raw_id = request.path_params.get(self.target_param)
                target_id = getattr(request.state, "audit_target_id", None)
                tenant_id = getattr(request.state, "audit_tenant_id", actor.tenant_id if actor else None)
                if raw_id is not None:
                    try:
                        target_id = UUID(raw_id)
                    except ValueError:
                        pass
                if self.target_is_tenant:
                    if actor is not None and actor.tenant_id is None and actor.has_role("super_admin"):
                        tenant_id = target_id
                    elif actor is None or target_id != tenant_id:
                        target_id = None
                request.app.state.audit_service.record(
                    action=f"{self.audit_namespace}.{self.name}",
                    outcome=outcome,
                    actor_id=actor.id if actor else None,
                    tenant_id=tenant_id,
                    resource_id=target_id,
                    resource_type=getattr(request.state, "audit_resource_type", self.resource_type),
                    feature=self.audit_features.get(self.name),
                    metadata={"http_status": status},
                )

        return audited
