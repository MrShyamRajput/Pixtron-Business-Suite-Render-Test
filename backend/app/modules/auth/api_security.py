from fastapi import HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute


SAFE_VALIDATION_TYPES = {
    "missing", "string_type", "string_too_short", "string_too_long",
    "string_pattern_mismatch", "json_invalid", "model_attributes_type",
}


class AuthRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def secured(request: Request):
            try:
                return await handler(request)
            except RequestValidationError as error:
                self.record_failure(request)
                detail = [
                    {
                        "type": item["type"],
                        "loc": item["loc"],
                        "msg": item["msg"] if item["type"] in SAFE_VALIDATION_TYPES else "Invalid value",
                    }
                    for item in error.errors()
                ]
                return JSONResponse(status_code=422, content={"detail": detail})
            except HTTPException:
                if not getattr(request.state, "auth_audited", False):
                    self.record_failure(request)
                raise

        return secured

    def record_failure(self, request: Request):
        actor = getattr(request.state, "audit_actor", None)
        request.app.state.audit_service.record(
            action=f"auth.{self.name}",
            outcome="failure",
            actor_id=actor.id if actor else None,
            tenant_id=actor.tenant_id if actor else None,
            resource_type="user",
            resource_id=actor.id if actor else None,
        )
