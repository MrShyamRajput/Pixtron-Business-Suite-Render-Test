from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, EmailStr, StringConstraints, model_validator

from app.modules.auth.coordination import coordinate_auth
from app.modules.auth.dependencies import get_current_user, require_super_admin
from app.modules.auth.enums import UserRole
from app.modules.auth.models import User
from app.modules.auth.repositories import DuplicateEmailError, DuplicateEmployeeError
from app.shared.email_service import EmailDeliveryError
from app.modules.settings.models import DataScope
from app.modules.settings.repositories import RoleConflict
from app.modules.settings.services import SettingsService
from app.modules.subscriptions.dependencies import get_allowed_modules, require_module_access
from app.modules.tenants.audit import CompanyAuditRoute


class SettingsAuditRoute(CompanyAuditRoute):
    audit_namespace = "settings"
    target_param = "role_id"
    target_is_tenant = False
    resource_type = "role"
    audit_features = {
        "list_permissions": "permission", "list_roles": "role", "get_role": "role",
        "list_role_grants": "permission", "replace_role_grants": "permission",
        "create_role": "custom_role", "delete_role": "custom_role", "rename_role": "custom_role",
        "create_employee_account": "employee_account",
        "reactivate_employee_account": "employee_account",
    }


class UserRoleAuditRoute(SettingsAuditRoute):
    target_param = "user_id"
    resource_type = "user"
    audit_features = {
        "assign_user_role": "role_assignment", "assign_company_admin": "role_assignment",
        "set_role_assignment_authority": "delegation", "set_employee_onboarding_authority": "delegation",
    }


class RoleName(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class EmployeeOnboarding(RoleName):
    employee_id: UUID
    email: EmailStr
    role_ids: list[UUID]


class GrantInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    permission_id: UUID
    scope: DataScope


class GrantReplacement(BaseModel):
    model_config = ConfigDict(extra="forbid")
    grants: list[GrantInput]


class RoleAssignment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role_id: UUID | None = None
    role_ids: list[UUID] | None = None

    @model_validator(mode="after")
    def validate_role_selection(self):
        if self.model_fields_set not in ({"role_id"}, {"role_ids"}):
            raise ValueError("Supply exactly one of role_id or role_ids")
        if self.role_id is None and not self.role_ids:
            raise ValueError("Supply at least one role ID")
        if self.role_ids is not None and len(self.role_ids) != len(set(self.role_ids)):
            raise ValueError("Role IDs must be unique")
        return self


class DelegationInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: bool


def require_settings_admin(user: User = Depends(get_current_user)) -> UUID:
    if not user.has_role(UserRole.COMPANY_ADMIN) or user.tenant_id is None:
        raise HTTPException(403, "Access denied")
    return user.tenant_id


def get_settings_service(request: Request) -> SettingsService:
    return request.app.state.settings_service


router = APIRouter(prefix="/settings", tags=["Settings"], route_class=SettingsAuditRoute)
assignments = APIRouter(route_class=UserRoleAuditRoute)
Tenant = Annotated[UUID, Depends(require_settings_admin)]
Actor = Annotated[User, Depends(get_current_user)]
Platform = Annotated[User, Depends(require_super_admin)]
Service = Annotated[SettingsService, Depends(get_settings_service)]


@router.get("/me/permissions")
@coordinate_auth
def list_my_effective_permissions(request: Request, actor: Actor, service: Service):
    if actor.tenant_id is None:
        raise HTTPException(403, "Company account required")
    allowed_modules = {
        module.code for module in get_allowed_modules(
            request, actor, request.app.state.subscription_service,
        )
    }
    definitions = {definition.id: definition for definition in service.permissions.list()}
    entries = [
        {
            "module": definition.module,
            "feature": definition.feature,
            "action": definition.action,
            "scope": scope,
        }
        for permission_id, scope in service.grant_pairs(actor.tenant_id, actor.role_codes)
        if (definition := definitions.get(permission_id)) is not None
        and not definition.platform
        and (not definition.requires_module or definition.module in allowed_modules)
    ]
    entries.sort(key=lambda entry: (
        entry["module"], entry["feature"], entry["action"], str(entry["scope"]),
    ))
    return {"success": True, "data": entries}


def role_operation(operation, *args):
    try:
        return operation(*args)
    except RoleConflict as error:
        raise HTTPException(409, str(error)) from None
    except LookupError as error:
        raise HTTPException(404, str(error)) from None


@router.get("/roles")
def list_roles(tenant_id: Tenant, service: Service):
    return {"success": True, "data": service.roles.list(tenant_id)}


@router.get("/permissions")
def list_permissions(tenant_id: Tenant, service: Service):
    return {"success": True, "data": service.permissions.list()}


@router.get("/roles/{role_id}")
def get_role(role_id: UUID, tenant_id: Tenant, service: Service):
    return {"success": True, "data": role_operation(service.roles.get, tenant_id, role_id)}


@router.post("/roles", status_code=201)
@coordinate_auth
def create_role(body: RoleName, request: Request, tenant_id: Tenant, service: Service):
    role = role_operation(service.roles.create, tenant_id, body.name)
    request.state.audit_target_id = role.id
    return {"success": True, "data": role}


@router.patch("/roles/{role_id}")
@coordinate_auth
def rename_role(role_id: UUID, body: RoleName, request: Request, tenant_id: Tenant, service: Service):
    return {"success": True, "data": role_operation(service.roles.rename, tenant_id, role_id, body.name)}


@router.delete("/roles/{role_id}")
@coordinate_auth
def delete_role(role_id: UUID, request: Request, tenant_id: Tenant, service: Service):
    return {"success": True, "data": role_operation(service.delete_role, tenant_id, role_id)}


def assignment_response(service: SettingsService, actor: User, tenant_id: UUID, user_id: UUID, body: RoleAssignment):
    if body.role_id is not None:
        return role_operation(service.assign_role, actor, tenant_id, user_id, body.role_id)
    return role_operation(service.assign_roles, actor, tenant_id, user_id, body.role_ids)


def grant_response(grants):
    return [{"permission_id": permission_id, "scope": scope} for permission_id, scope in grants.items()]


@router.get("/roles/{role_id}/permissions")
def list_role_grants(role_id: UUID, tenant_id: Tenant, service: Service):
    role = role_operation(service.roles.get, tenant_id, role_id)
    return {"success": True, "data": grant_response(service.grants(tenant_id, role.code))}


@router.put("/roles/{role_id}/permissions")
@coordinate_auth
def replace_role_grants(
    role_id: UUID, body: GrantReplacement, request: Request, tenant_id: Tenant, service: Service,
):
    grants = role_operation(
        service.replace_grants,
        tenant_id, role_id, [(grant.permission_id, grant.scope) for grant in body.grants],
    )
    return {"success": True, "data": grant_response(grants)}


@assignments.put("/users/{user_id}/role")
@coordinate_auth
def assign_user_role(
    user_id: UUID, body: RoleAssignment, request: Request, actor: Actor, service: Service,
):
    if actor.tenant_id is None:
        raise HTTPException(403, "Company account required")
    role = assignment_response(service, actor, actor.tenant_id, user_id, body)
    return {"success": True, "data": role}


@assignments.put("/tenants/{tenant_id}/users/{user_id}/role")
@coordinate_auth
def assign_company_admin(
    tenant_id: UUID, user_id: UUID, body: RoleAssignment, request: Request, actor: Platform, service: Service,
):
    request.state.audit_tenant_id = tenant_id
    role = assignment_response(service, actor, tenant_id, user_id, body)
    return {"success": True, "data": role}


@assignments.put("/users/{user_id}/role-assignment-authority")
@coordinate_auth
def set_role_assignment_authority(
    user_id: UUID, body: DelegationInput, request: Request, actor: Actor, service: Service,
):
    role_operation(service.delegate, actor, user_id, body.enabled)
    return {"success": True, "data": {"enabled": body.enabled}}


@router.get("/tenants/{tenant_id}/roles")
def list_tenant_roles_for_platform(
    tenant_id: UUID, request: Request, actor: Platform, service: Service,
):
    role_operation(request.app.state.company_service.get, tenant_id)
    request.state.audit_tenant_id = tenant_id
    return {"success": True, "data": service.roles.list(tenant_id)}


@assignments.put("/users/{user_id}/employee-onboarding-authority")
@coordinate_auth
def set_employee_onboarding_authority(
    user_id: UUID, body: DelegationInput, request: Request, actor: Actor, service: Service,
):
    role_operation(service.allow_employee_onboarding, actor, user_id, body.enabled)
    return {"success": True, "data": {"enabled": body.enabled}}


@router.post("/employee-accounts", status_code=201)
@coordinate_auth
def create_employee_account(body: EmployeeOnboarding, request: Request, actor: Actor, service: Service):
    try:
        account = role_operation(
            service.onboard_employee, actor, body.employee_id, body.name, str(body.email), body.role_ids,
        )
    except (DuplicateEmailError, DuplicateEmployeeError) as error:
        raise HTTPException(409, str(error)) from None
    except EmailDeliveryError:
        raise HTTPException(503, "Invitation delivery unavailable. Retry this operation.") from None
    request.state.audit_target_id = account.id
    request.state.audit_resource_type = "user"
    return {
        "success": True,
        "data": {"id": account.id, "employee_id": account.employee_id,
                 "roles": sorted(account.role_codes), "status": account.status},
    }


@router.post("/employee-accounts/{employee_id}/reactivate", dependencies=[Depends(require_module_access("hr"))])
@coordinate_auth
def reactivate_employee_account(employee_id: UUID, request: Request, actor: Actor, service: Service):
    if not request.app.state.company_service.allows_access(actor.tenant_id):
        raise HTTPException(401, "Invalid or expired session")
    request.state.audit_target_id = employee_id
    request.state.audit_resource_type = "employee"
    try:
        account = role_operation(service.reactivate_employee_account, actor, employee_id)
    except EmailDeliveryError:
        raise HTTPException(503, "Invitation delivery unavailable. Retry this operation.") from None
    return {"success": True, "data": {"employee_id": account.employee_id, "status": account.status}}


router.include_router(assignments)
