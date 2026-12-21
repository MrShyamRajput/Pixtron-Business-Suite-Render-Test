from dataclasses import asdict
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from starlette.concurrency import run_in_threadpool
from starlette.requests import ClientDisconnect

from app.modules.auth.coordination import coordinate_auth
from app.modules.auth.dependencies import get_current_user, require_super_admin
from app.modules.auth.enums import UserRole
from app.modules.auth.models import User
from app.modules.auth.repositories import DuplicateEmailError
from app.modules.subscriptions.schemas import AssignmentInput
from app.modules.tenants.audit import CompanyAuditRoute
from app.modules.tenants.models import Company, CompanyStatus
from app.modules.tenants.logos import (
    LOGO_FORMATS, MAX_LOGO_BYTES, InvalidLogo, LogoStorageError, LogoTooLarge, UnsupportedLogoFormat,
)
from app.modules.tenants.schemas import CompanyRegistration, CompanyUpdate
from app.modules.tenants.services import CompanyService
from app.shared.email_service import EmailDeliveryError


router = APIRouter(prefix="/companies", tags=["Companies"], route_class=CompanyAuditRoute)


def get_company_service(request: Request) -> CompanyService:
    return request.app.state.company_service


def response(company: Company):
    data = asdict(company)
    del data["invitation_expires_at"]
    del data["subscription_revision"]
    return {"success": True, "data": data}


def execute(operation, *args):
    try:
        return response(operation(*args))
    except EmailDeliveryError:
        raise HTTPException(503, "Invitation delivery unavailable. Retry this operation.") from None
    except DuplicateEmailError:
        raise HTTPException(409, "Email already registered") from None
    except LookupError:
        raise HTTPException(404, "Company not found") from None
    except ValueError as error:
        raise HTTPException(400, str(error)) from None


@router.post("", status_code=201, dependencies=[Depends(require_super_admin)])
def register_company(
    body: CompanyRegistration, request: Request,
    service: CompanyService = Depends(get_company_service),
):
    result = execute(
        service.register,
        body.model_dump(exclude={"admin", "subscription"}),
        body.admin.model_dump(),
        body.subscription.to_assignment(),
    )
    request.state.audit_target_id = result["data"]["id"]
    return result


@router.get("", dependencies=[Depends(require_super_admin)])
def list_companies(
    search: str | None = None,
    status: CompanyStatus | None = None,
    plan_id: UUID | None = None,
    service: CompanyService = Depends(get_company_service),
):
    return {
        "success": True,
        "data": [
            response(company)["data"] | {"can_resend_invitation": service.can_resend_invitation(company)}
            for company in service.list(search, status, plan_id)
        ],
    }


def require_company_access(company_id: UUID, actor: User):
    if actor.has_role(UserRole.SUPER_ADMIN) and actor.tenant_id is None:
        return
    if not actor.has_role(UserRole.COMPANY_ADMIN) or actor.tenant_id != company_id:
        raise HTTPException(403, "Access denied")


@router.get("/{company_id}")
def get_company(
    company_id: UUID,
    actor: User = Depends(get_current_user),
    service: CompanyService = Depends(get_company_service),
):
    require_company_access(company_id, actor)
    return execute(service.get, actor.tenant_id or company_id)


@router.patch("/{company_id}")
def update_company(
    company_id: UUID,
    body: CompanyUpdate,
    actor: User = Depends(get_current_user),
    service: CompanyService = Depends(get_company_service),
):
    require_company_access(company_id, actor)
    fields = body.model_dump(exclude_unset=True)
    if actor.has_role(UserRole.COMPANY_ADMIN) and fields.keys() - {"email", "phone", "address"}:
        raise HTTPException(403, "Company Admin can update only company email, phone, and address")
    return execute(service.update_profile, actor.tenant_id or company_id, fields)


@router.put("/{company_id}/subscription", dependencies=[Depends(require_super_admin)])
@coordinate_auth
def assign_subscription(
    company_id: UUID, body: AssignmentInput, request: Request, service: CompanyService = Depends(get_company_service),
):
    return execute(service.assign, company_id, body.to_assignment())


@router.post("/{company_id}/activate", dependencies=[Depends(require_super_admin)])
@coordinate_auth
def activate_company(
    company_id: UUID, request: Request, service: CompanyService = Depends(get_company_service),
):
    return execute(service.activate, company_id)


@router.post("/{company_id}/deactivate", dependencies=[Depends(require_super_admin)])
@coordinate_auth
def deactivate_company(
    company_id: UUID, request: Request, service: CompanyService = Depends(get_company_service),
):
    return execute(service.deactivate, company_id)


@router.delete("/{company_id}", dependencies=[Depends(require_super_admin)])
@coordinate_auth
def delete_company(
    company_id: UUID, request: Request, service: CompanyService = Depends(get_company_service),
):
    return execute(service.delete, company_id)


@router.post("/{company_id}/invitation/resend", dependencies=[Depends(require_super_admin)])
def resend_invitation(company_id: UUID, service: CompanyService = Depends(get_company_service)):
    return execute(service.resend_invitation, company_id)


async def _read_logo(request: Request) -> tuple[bytes, str]:
    media_type = request.headers.get("content-type", "").partition(";")[0].strip().lower()
    if media_type not in LOGO_FORMATS:
        raise HTTPException(415, "Use image/png or image/jpeg")
    declared_length = request.headers.get("content-length")
    if declared_length is not None:
        try:
            length = int(declared_length)
        except ValueError:
            raise HTTPException(400, "Invalid Content-Length") from None
        if length < 0:
            raise HTTPException(400, "Invalid Content-Length")
        if length > MAX_LOGO_BYTES:
            raise HTTPException(413, "Logo exceeds 2 MiB")

    data = bytearray()
    try:
        async for chunk in request.stream():
            if len(chunk) > MAX_LOGO_BYTES - len(data):
                raise HTTPException(413, "Logo exceeds 2 MiB")
            data.extend(chunk)
    except ClientDisconnect:
        raise HTTPException(400, "Upload incomplete") from None
    return bytes(data), media_type


def _logo_operation(operation, *args):
    try:
        return operation(*args)
    except LookupError:
        raise HTTPException(404, "Company logo not found") from None
    except LogoTooLarge as error:
        raise HTTPException(413, str(error)) from None
    except UnsupportedLogoFormat as error:
        raise HTTPException(415, str(error)) from None
    except InvalidLogo as error:
        raise HTTPException(422, str(error)) from None
    except LogoStorageError:
        raise HTTPException(503, "Company logo storage unavailable") from None


def _require_current_logo_access(service: CompanyService, actor: User):
    if actor.tenant_id is not None and not service.allows_access(actor.tenant_id):
        raise HTTPException(401, "Invalid or expired session")


def _require_logo_admin(company_id: UUID, actor: User):
    if actor.tenant_id != company_id or not actor.has_role(UserRole.COMPANY_ADMIN):
        raise HTTPException(403, "Access denied")


@coordinate_auth
def _commit_logo(*, request: Request, actor: User, service: CompanyService, data: bytes, media_type: str):
    _require_current_logo_access(service, actor)
    _logo_operation(service.replace_logo, actor.tenant_id, data, media_type)


@router.put(
    "/{company_id}/logo", status_code=204,
    openapi_extra={"requestBody": {"required": True, "content": {
        media_type: {"schema": {"type": "string", "format": "binary"}} for media_type in LOGO_FORMATS
    }}},
)
async def upload_company_logo(
    company_id: UUID, request: Request, actor: User = Depends(get_current_user),
    service: CompanyService = Depends(get_company_service),
):
    _require_logo_admin(company_id, actor)
    data, media_type = await _read_logo(request)
    await run_in_threadpool(_commit_logo, request=request, actor=actor, service=service, data=data, media_type=media_type)
    return Response(status_code=204)


@router.get(
    "/{company_id}/logo", response_class=Response,
    responses={200: {"content": {
        media_type: {"schema": {"type": "string", "format": "binary"}} for media_type in LOGO_FORMATS
    }}},
)
@coordinate_auth
def get_company_logo(
    company_id: UUID, request: Request, actor: User = Depends(get_current_user),
    service: CompanyService = Depends(get_company_service),
):
    require_company_access(company_id, actor)
    _require_current_logo_access(service, actor)
    logo = _logo_operation(service.get_logo, company_id)
    return Response(logo.data, media_type=logo.media_type, headers={
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    })


@router.delete("/{company_id}/logo", status_code=204)
@coordinate_auth
def remove_company_logo(
    company_id: UUID, request: Request, actor: User = Depends(get_current_user),
    service: CompanyService = Depends(get_company_service),
):
    _require_logo_admin(company_id, actor)
    _require_current_logo_access(service, actor)
    _logo_operation(service.remove_logo, company_id)
    return Response(status_code=204)
