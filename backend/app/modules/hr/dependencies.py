from functools import wraps
from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, Request

from app.modules.auth.api_security import AuthRoute
from app.modules.auth.coordination import coordinate_auth
from app.modules.auth.dependencies import get_current_user
from app.modules.auth.models import User
from app.modules.hr.errors import HRConflict, HRNotFound, HRRuleError


Actor = Annotated[User, Depends(get_current_user)]


def hr_operation(operation):
    @coordinate_auth
    @wraps(operation)
    def perform(*args, **kwargs):
        try:
            return operation(*args, **kwargs)
        except HRNotFound as error:
            raise HTTPException(404, str(error)) from None
        except HRConflict as error:
            raise HTTPException(409, str(error)) from None
        except HRRuleError as error:
            raise HTTPException(422, str(error)) from None

    return perform


class HRMutationRoute(AuthRoute):
    def record_failure(self, request: Request):
        # The wrapper records each mutation once, including sanitized validation failures.
        pass

    def get_route_handler(self):
        handler = super().get_route_handler()
        if self.methods == {"GET"}:
            return handler
        features = {"employees": "employee", "departments": "department", "teams": "team",
                    "attendance": "attendance",
                    "leaves": "leave", "holiday-calendar": "holiday",
                    "payroll": "payroll",
                    "mailbox-verification": "employee"}
        feature = ("salary_structure" if "salary-structures" in self.path.split("/") else
                   next(features[part] for part in self.path.split("/") if part in features))

        async def audited(request: Request):
            status = 500
            try:
                response = await handler(request)
                status = response.status_code
                return response
            except HTTPException as error:
                status = error.status_code
                raise
            finally:
                actor = getattr(request.state, "audit_actor", None)
                target = getattr(request.state, "audit_target_id", None)
                raw_id = request.path_params.get("structure_id" if feature == "salary_structure" else feature + "_id")
                if raw_id and target is None:
                    try:
                        target = UUID(raw_id)
                    except ValueError:
                        pass
                request.app.state.audit_service.record(
                    action=f"hr.{self.name}", outcome="success" if status < 400 else "failure",
                    actor_id=actor.id if actor else None,
                    tenant_id=getattr(request.state, "audit_tenant_id", actor.tenant_id if actor else None),
                    resource_type=feature, resource_id=target, feature=feature,
                    metadata={"http_status": status},
                )

        return audited
