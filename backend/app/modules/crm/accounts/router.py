import csv
import io
import json
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse

from app.modules.crm.common import APIResponse, DuplicateRecordError
from app.modules.crm.common import AuthenticatedContext, get_authenticated_context, CRMAuditRoute
from app.modules.crm.accounts.repository import AccountRepository, InMemoryAccountRepository
from app.modules.crm.accounts.schemas import (
    AccountBulkDelete,
    AccountContactLinkRequest,
    AccountContactLinks,
    AccountCreate,
    AccountHistoryEntry,
    AccountImportResult,
    AccountNote,
    AccountNoteCreate,
    AccountPage,
    AccountRecord,
    AccountType,
    AccountTypeUpdate,
    AccountUpdate,
    BulkDeleteResult,
)
from app.modules.crm.accounts.service import AccountNotFound, AccountService
from app.modules.crm.contacts.repository import ContactRepository
from app.modules.crm.contacts.router import get_contact_repository

router = APIRouter(prefix="/accounts", tags=["accounts"], dependencies=[Depends(get_authenticated_context)], route_class=CRMAuditRoute)
_tenant_repositories: dict[UUID, InMemoryAccountRepository] = {}


def get_account_repository(
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
) -> AccountRepository:
    repository = _tenant_repositories.get(context.tenant_id)
    if repository is None:
        repository = InMemoryAccountRepository()
        _tenant_repositories[context.tenant_id] = repository
    return repository


def get_account_service(
    repository: Annotated[AccountRepository, Depends(get_account_repository)],
    contacts: Annotated[ContactRepository, Depends(get_contact_repository)],
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
) -> AccountService:
    return AccountService(repository, actor_id=context.user_id, contacts=contacts)


AccountServiceDep = Annotated[AccountService, Depends(get_account_service)]


def _not_found(exc: AccountNotFound) -> HTTPException:
    return HTTPException(status_code=404, detail=str(exc))


def _check_limit(limit: int) -> None:
    if limit not in {5, 10, 25, 50}:
        raise HTTPException(status_code=422, detail="limit must be one of 5, 10, 25, or 50")


@router.get("", response_model=APIResponse[AccountPage])
def list_accounts(
    service: AccountServiceDep,
    search: str | None = None,
    account_type: AccountType | None = Query(default=None, alias="type"),
    industry: str | None = None,
    country: str | None = None,
    sort_by: str = Query(default="createdAt", alias="sortBy",
                         pattern="^(name|type|industry|email|phone|country|annualRevenue|createdAt|updatedAt)$"),
    sort_order: str = Query(default="desc", alias="sortOrder", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=5, le=50),
) -> APIResponse[AccountPage]:
    _check_limit(limit)
    accounts, total = service.list(search=search, account_type=account_type, industry=industry, country=country,
                                   sort_by=sort_by, sort_order=sort_order, page=page, limit=limit)
    return APIResponse(data=AccountPage(items=accounts, total=total, page=page, limit=limit,
                                        pages=(total + limit - 1) // limit))


@router.get("/export", response_class=StreamingResponse)
def export_accounts(
    service: AccountServiceDep,
    search: str | None = None,
    account_type: AccountType | None = Query(default=None, alias="type"),
    industry: str | None = None,
    country: str | None = None,
) -> StreamingResponse:
    filters = dict(search=search, account_type=account_type, industry=industry, country=country,
                   page=1, limit=50)
    accounts, total = service.list(**filters)
    if total > len(accounts):
        accounts, _ = service.list(**(filters | {"limit": total}))
    fields = ["id", "name", "type", "industry", "email", "emails", "phone", "country", "website", "gstin",
              "annualRevenue", "billingAddress", "shippingAddress", "notes", "assignedTo", "createdAt", "updatedAt"]
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=fields)
    writer.writeheader()
    for account in accounts:
        row = account.model_dump(mode="json")
        row["emails"] = json.dumps(row.get("emails", []), ensure_ascii=False)
        for field in ("billingAddress", "shippingAddress"):
            row[field] = json.dumps(row[field], ensure_ascii=False) if row.get(field) is not None else ""
        writer.writerow({field: row.get(field, "") for field in fields})
    output.seek(0)
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=accounts.csv"})


@router.post("/import", response_model=APIResponse[AccountImportResult], status_code=status.HTTP_201_CREATED)
async def import_accounts(service: AccountServiceDep, file: UploadFile = File(...)) -> APIResponse[AccountImportResult]:
    if file.filename is None or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Upload a CSV file")
    try:
        text = (await file.read()).decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text))
        if not reader.fieldnames or "name" not in reader.fieldnames:
            raise ValueError("CSV must include a name column")
        parsed = []
        for row in reader:
            values = {key: row.get(key) or None for key in AccountCreate.model_fields
                      if key in row and row.get(key) not in (None, "")}
            for field in ("billingAddress", "shippingAddress"):
                if isinstance(values.get(field), str):
                    values[field] = json.loads(values[field])
            if isinstance(values.get("emails"), str):
                values["emails"] = json.loads(values["emails"])
            parsed.append(AccountCreate.model_validate(values))
    except (UnicodeDecodeError, csv.Error, ValueError) as exc:
        raise HTTPException(status_code=422, detail="Invalid CSV") from exc
    except Exception as exc:
        raise HTTPException(status_code=422, detail="Invalid CSV row") from exc
    try:
        records = service.create_many(parsed)
    except DuplicateRecordError as exc:
        raise HTTPException(status_code=409, detail="An identical account already exists") from exc
    return APIResponse(message="Accounts imported", data=AccountImportResult(imported=len(records), accounts=records))


@router.post("", response_model=APIResponse[AccountRecord], status_code=status.HTTP_201_CREATED)
def create_account(payload: AccountCreate, service: AccountServiceDep) -> APIResponse[AccountRecord]:
    try:
        return APIResponse(message="Account created", data=service.create(payload))
    except DuplicateRecordError as exc:
        raise HTTPException(status_code=409, detail="An identical account already exists") from exc


@router.get("/{account_id}", response_model=APIResponse[AccountRecord])
def get_account(account_id: UUID, service: AccountServiceDep) -> APIResponse[AccountRecord]:
    try:
        return APIResponse(data=service.get(account_id))
    except AccountNotFound as exc:
        raise _not_found(exc) from exc


@router.patch("/{account_id}", response_model=APIResponse[AccountRecord])
def update_account(account_id: UUID, payload: AccountUpdate,
                   service: AccountServiceDep) -> APIResponse[AccountRecord]:
    try:
        return APIResponse(message="Account updated", data=service.update(account_id, payload))
    except AccountNotFound as exc:
        raise _not_found(exc) from exc


@router.delete("/{account_id}", response_model=APIResponse[BulkDeleteResult])
def delete_account(account_id: UUID, service: AccountServiceDep) -> APIResponse[BulkDeleteResult]:
    deleted, missing = service.delete_many([account_id])
    return APIResponse(message="Account archival processed", data=BulkDeleteResult(archivedIds=deleted,
                                                                                      notFoundIds=missing))


@router.delete("", response_model=APIResponse[BulkDeleteResult])
def delete_accounts(payload: AccountBulkDelete, service: AccountServiceDep) -> APIResponse[BulkDeleteResult]:
    deleted, missing = service.delete_many(payload.ids)
    return APIResponse(message="Account archival processed", data=BulkDeleteResult(archivedIds=deleted,
                                                                                      notFoundIds=missing))


@router.patch("/{account_id}/type", response_model=APIResponse[AccountRecord])
def update_account_type(account_id: UUID, payload: AccountTypeUpdate,
                        service: AccountServiceDep) -> APIResponse[AccountRecord]:
    try:
        return APIResponse(message="Account type updated", data=service.update_type(account_id, payload.type))
    except AccountNotFound as exc:
        raise _not_found(exc) from exc


@router.get("/{account_id}/contacts", response_model=APIResponse[AccountContactLinks])
def list_account_contacts(account_id: UUID, service: AccountServiceDep) -> APIResponse[AccountContactLinks]:
    try:
        return APIResponse(data=service.contacts(account_id))
    except AccountNotFound as exc:
        raise _not_found(exc) from exc


@router.post("/{account_id}/contacts", response_model=APIResponse[AccountContactLinks],
             status_code=status.HTTP_201_CREATED)
def link_account_contacts(account_id: UUID, payload: AccountContactLinkRequest,
                          service: AccountServiceDep) -> APIResponse[AccountContactLinks]:
    try:
        return APIResponse(message="Contacts linked", data=service.link_contacts(account_id, payload.contactIds))
    except AccountNotFound as exc:
        raise _not_found(exc) from exc


@router.delete("/{account_id}/contacts/{contact_id}", response_model=APIResponse[AccountContactLinks])
def unlink_account_contact(account_id: UUID, contact_id: UUID,
                           service: AccountServiceDep) -> APIResponse[AccountContactLinks]:
    try:
        service.unlink_contact(account_id, contact_id)
        return APIResponse(message="Contact unlinked", data=service.contacts(account_id))
    except AccountNotFound as exc:
        raise _not_found(exc) from exc


@router.get("/{account_id}/history", response_model=APIResponse[list[AccountHistoryEntry]])
def account_history(account_id: UUID, service: AccountServiceDep) -> APIResponse[list[AccountHistoryEntry]]:
    try:
        return APIResponse(data=service.history(account_id))
    except AccountNotFound as exc:
        raise _not_found(exc) from exc


@router.post("/{account_id}/notes", response_model=APIResponse[AccountNote], status_code=status.HTTP_201_CREATED)
def add_account_note(account_id: UUID, payload: AccountNoteCreate,
                     service: AccountServiceDep) -> APIResponse[AccountNote]:
    try:
        return APIResponse(message="Note added", data=service.add_note(account_id, payload.text))
    except AccountNotFound as exc:
        raise _not_found(exc) from exc
