from dataclasses import dataclass
import json
from typing import Generic, TypeVar
from uuid import UUID

from fastapi import Depends, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel

from app.modules.auth.dependencies import get_current_user
from app.modules.auth.models import User
from app.modules.auth.api_security import AuthRoute
from app.modules.settings.dependencies import resolve_permission
from app.modules.settings.models import DataScope
from app.modules.settings.scopes import ResourceScope

T = TypeVar("T")


class DuplicateRecordError(Exception):
    """Raised when an identical active CRM record already exists."""


def record_signature(record: BaseModel) -> str:
    """Compare complete business payloads while ignoring generated record metadata."""
    values = record.model_dump(mode="json", exclude={"id", "createdAt", "updatedAt", "archivedAt",
                                                       "noteEntries"})

    def normalize(value):
        if isinstance(value, dict):
            return {key: normalize(item) for key, item in sorted(value.items())}
        if isinstance(value, list):
            return [normalize(item) for item in value]
        if isinstance(value, str):
            return value.strip().casefold()
        return value

    return json.dumps(normalize(values), sort_keys=True, separators=(",", ":"))


class APIResponse(BaseModel, Generic[T]):
    success: bool = True
    message: str = "OK"
    data: T


@dataclass(frozen=True)
class AuthenticatedContext:
    tenant_id: UUID
    user_id: UUID
    permissions: frozenset[str] = frozenset()


def get_authenticated_context(request: Request, user: User = Depends(get_current_user)) -> AuthenticatedContext:
    endpoint = request.scope.get("endpoint")
    action = getattr(endpoint, "__name__", "")
    feature = next((part for part in request.url.path.split("/")
                    if part in {"leads", "contacts", "accounts", "opportunities", "follow-ups"}), "")
    if feature not in {"leads", "contacts", "accounts", "opportunities", "follow-ups"}:
        raise HTTPException(403, "Permission denied")
    access = resolve_permission(request, user, ("crm", feature, action))
    access.require(ResourceScope(tenant_id=user.tenant_id))
    request.state.audit_actor = user
    return AuthenticatedContext(tenant_id=user.tenant_id, user_id=user.id)


class CRMAuditRoute(AuthRoute):
    def record_failure(self, request: Request):
        pass

    def get_route_handler(self):
        handler = super().get_route_handler()

        async def audited(request: Request):
            status = 500
            try:
                response = await handler(request)
                status = response.status_code
                return response
            except HTTPException as error:
                status = error.status_code
                raise
            except RequestValidationError:
                status = 422
                raise
            finally:
                actor = getattr(request.state, "audit_actor", None)
                if self.methods != {"GET"}:
                    feature = next((part for part in self.path.split("/")
                                    if part in {"leads", "contacts", "accounts", "opportunities", "follow-ups"}), "crm")
                    target = None
                    for value in request.path_params.values():
                        try:
                            target = UUID(str(value))
                            break
                        except ValueError:
                            continue
                    if target is None and status < 400:
                        try:
                            payload = json.loads(response.body)
                            target = UUID(str(payload["data"]["id"]))
                        except (AttributeError, KeyError, TypeError, ValueError):
                            pass
                    request.app.state.audit_service.record(
                        action=f"crm.{self.name}", outcome="success" if status < 400 else "failure",
                        actor_id=actor.id if actor else None,
                        tenant_id=actor.tenant_id if actor else None,
                        module="crm", feature=feature.replace("-", "_"),
                        resource_type="crm_record", resource_id=target,
                        metadata={"http_status": status},
                    )

        return audited
