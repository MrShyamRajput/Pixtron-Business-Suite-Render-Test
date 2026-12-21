import csv
import io
import json
from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse

from app.modules.crm.common import APIResponse, DuplicateRecordError
from app.modules.crm.common import AuthenticatedContext, get_authenticated_context, CRMAuditRoute
from app.modules.crm.contacts.repository import ContactRepository, InMemoryContactRepository
from app.modules.crm.contacts.schemas import (
    BulkDeleteResult,
    CommunicationCreate,
    CommunicationRecord,
    CommunicationUpdate,
    ContactBulkDelete,
    ContactCreate,
    ContactHistoryEntry,
    ContactImportResult,
    ContactNote,
    ContactNoteCreate,
    ContactNoteUpdate,
    ContactPage,
    ContactRecord,
    ContactUpdate,
)
from app.modules.crm.contacts.service import ContactNotFound, ContactService

router = APIRouter(prefix="/contacts", tags=["contacts"], dependencies=[Depends(get_authenticated_context)], route_class=CRMAuditRoute)
_tenant_repositories: dict[UUID, InMemoryContactRepository] = {}


def get_contact_repository(
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
) -> ContactRepository:
    repository = _tenant_repositories.get(context.tenant_id)
    if repository is None:
        repository = InMemoryContactRepository()
        _tenant_repositories[context.tenant_id] = repository
    return repository


def get_contact_service(
    repository: Annotated[ContactRepository, Depends(get_contact_repository)],
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
) -> ContactService:
    return ContactService(repository, actor_id=context.user_id)


ContactServiceDep = Annotated[ContactService, Depends(get_contact_service)]


def _not_found(exc: ContactNotFound) -> HTTPException:
    return HTTPException(status_code=404, detail=str(exc))


def _check_limit(limit: int) -> None:
    if limit not in {5, 10, 25, 50}:
        raise HTTPException(status_code=422, detail="limit must be one of 5, 10, 25, or 50")


@router.get("", response_model=APIResponse[ContactPage])
def list_contacts(
    service: ContactServiceDep,
    search: str | None = None,
    country: str | None = None,
    account: str | None = None,
    designation: str | None = None,
    created_at: date | None = Query(default=None, alias="createdAt"),
    updated_at: date | None = Query(default=None, alias="updatedAt"),
    sort_by: str = Query(default="createdAt", alias="sortBy",
                         pattern="^(firstName|lastName|fullName|department|email|mobile|country|account|accountId|leadSource|createdAt|updatedAt)$"),
    sort_order: str = Query(default="desc", alias="sortOrder", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=5, le=50),
) -> APIResponse[ContactPage]:
    _check_limit(limit)
    contacts, total = service.list(search=search, country=country, account=account, designation=designation,
                                   created_at=created_at, updated_at=updated_at, sort_by=sort_by,
                                   sort_order=sort_order, page=page, limit=limit)
    return APIResponse(data=ContactPage(items=contacts, total=total, page=page, limit=limit,
                                        pages=(total + limit - 1) // limit))


@router.get("/export", response_class=StreamingResponse)
def export_contacts(
    service: ContactServiceDep,
    search: str | None = None,
    country: str | None = None,
    account: str | None = None,
    designation: str | None = None,
    created_at: date | None = Query(default=None, alias="createdAt"),
    updated_at: date | None = Query(default=None, alias="updatedAt"),
) -> StreamingResponse:
    filters = dict(search=search, country=country, account=account, designation=designation,
                   created_at=created_at, updated_at=updated_at, page=1, limit=50)
    contacts, total = service.list(**filters)
    if total > len(contacts):
        contacts, _ = service.list(**(filters | {"limit": total}))
    output = io.StringIO(newline="")
    fields = ["id", "salutation", "firstName", "lastName", "mobile", "department", "accountId", "emails",
              "primaryAddress", "otherAddress", "copyPrimaryAddress", "description", "assignedTo", "leadSource",
              "notes", "createdAt", "updatedAt"]
    writer = csv.DictWriter(output, fieldnames=fields)
    writer.writeheader()
    for contact in contacts:
        row = contact.model_dump(mode="json")
        row["emails"] = ";".join(email.email for email in contact.emails)
        for address_field in ("primaryAddress", "otherAddress"):
            address = row.get(address_field)
            row[address_field] = json.dumps(address, ensure_ascii=False) if address is not None else ""
        writer.writerow({field: row.get(field, "") for field in fields})
    output.seek(0)
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=contacts.csv"})


@router.post("/import", response_model=APIResponse[ContactImportResult], status_code=status.HTTP_201_CREATED)
async def import_contacts(service: ContactServiceDep, file: UploadFile = File(...)) -> APIResponse[ContactImportResult]:
    if file.filename is None or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Upload a CSV file")
    try:
        content = (await file.read()).decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(content))
        if not reader.fieldnames or not {"firstName", "lastName"}.issubset(reader.fieldnames):
            raise ValueError("CSV must include firstName and lastName columns")
        parsed = []
        for row in reader:
            values = {key: row.get(key) or None for key in ContactCreate.model_fields
                      if key in row and row.get(key) not in (None, "")}
            if isinstance(values.get("emails"), str):
                values["emails"] = [{"email": address.strip(), "primary": index == 0}
                                     for index, address in enumerate(values["emails"].split(";")) if address.strip()]
            for address_field in ("primaryAddress", "otherAddress"):
                if isinstance(values.get(address_field), str):
                    values[address_field] = json.loads(values[address_field])
            parsed.append(ContactCreate.model_validate(values))
    except (UnicodeDecodeError, csv.Error, ValueError) as exc:
        raise HTTPException(status_code=422, detail="Invalid CSV") from exc
    except Exception as exc:
        raise HTTPException(status_code=422, detail="Invalid CSV row") from exc
    try:
        contacts = service.create_many(parsed)
    except DuplicateRecordError as exc:
        raise HTTPException(status_code=409, detail="An identical contact already exists") from exc
    return APIResponse(message="Contacts imported", data=ContactImportResult(imported=len(contacts), contacts=contacts))


@router.post("", response_model=APIResponse[ContactRecord], status_code=status.HTTP_201_CREATED)
def create_contact(payload: ContactCreate, service: ContactServiceDep) -> APIResponse[ContactRecord]:
    try:
        return APIResponse(message="Contact created", data=service.create(payload))
    except DuplicateRecordError as exc:
        raise HTTPException(status_code=409, detail="An identical contact already exists") from exc


@router.get("/{contact_id}", response_model=APIResponse[ContactRecord])
def get_contact(contact_id: UUID, service: ContactServiceDep) -> APIResponse[ContactRecord]:
    try:
        return APIResponse(data=service.get(contact_id))
    except ContactNotFound as exc:
        raise _not_found(exc) from exc


@router.patch("/{contact_id}", response_model=APIResponse[ContactRecord])
def update_contact(contact_id: UUID, payload: ContactUpdate, service: ContactServiceDep) -> APIResponse[ContactRecord]:
    try:
        return APIResponse(message="Contact updated", data=service.update(contact_id, payload))
    except ContactNotFound as exc:
        raise _not_found(exc) from exc


@router.delete("/{contact_id}", response_model=APIResponse[BulkDeleteResult])
def delete_contact(contact_id: UUID, service: ContactServiceDep) -> APIResponse[BulkDeleteResult]:
    deleted, missing = service.delete_many([contact_id])
    return APIResponse(message="Contact deletion processed", data=BulkDeleteResult(deletedIds=deleted,
                                                                                      notFoundIds=missing))


@router.delete("", response_model=APIResponse[BulkDeleteResult])
def delete_contacts(payload: ContactBulkDelete, service: ContactServiceDep) -> APIResponse[BulkDeleteResult]:
    deleted, missing = service.delete_many(payload.ids)
    return APIResponse(message="Contact deletion processed", data=BulkDeleteResult(deletedIds=deleted,
                                                                                      notFoundIds=missing))


@router.get("/{contact_id}/communications", response_model=APIResponse[list[CommunicationRecord]])
def list_communications(contact_id: UUID, service: ContactServiceDep) -> APIResponse[list[CommunicationRecord]]:
    try:
        return APIResponse(data=service.communications(contact_id))
    except ContactNotFound as exc:
        raise _not_found(exc) from exc


@router.post("/{contact_id}/communications", response_model=APIResponse[CommunicationRecord],
             status_code=status.HTTP_201_CREATED)
def log_communication(contact_id: UUID, payload: CommunicationCreate,
                      service: ContactServiceDep) -> APIResponse[CommunicationRecord]:
    try:
        return APIResponse(message="Communication logged", data=service.add_communication(contact_id, payload))
    except ContactNotFound as exc:
        raise _not_found(exc) from exc


@router.patch("/{contact_id}/communications/{communication_id}",
              response_model=APIResponse[CommunicationRecord])
def update_communication(contact_id: UUID, communication_id: UUID, payload: CommunicationUpdate,
                         service: ContactServiceDep) -> APIResponse[CommunicationRecord]:
    try:
        return APIResponse(message="Communication updated",
                           data=service.update_communication(contact_id, communication_id, payload))
    except ContactNotFound as exc:
        raise _not_found(exc) from exc


@router.delete("/{contact_id}/communications/{communication_id}",
               response_model=APIResponse[dict])
def delete_communication(contact_id: UUID, communication_id: UUID,
                         service: ContactServiceDep) -> APIResponse[dict]:
    try:
        service.delete_communication(contact_id, communication_id)
        return APIResponse(message="Communication deleted", data={"deletedId": communication_id})
    except ContactNotFound as exc:
        raise _not_found(exc) from exc


@router.get("/{contact_id}/notes", response_model=APIResponse[list[ContactNote]])
def list_contact_notes(contact_id: UUID, service: ContactServiceDep) -> APIResponse[list[ContactNote]]:
    try:
        return APIResponse(data=service.notes(contact_id))
    except ContactNotFound as exc:
        raise _not_found(exc) from exc


@router.post("/{contact_id}/notes", response_model=APIResponse[ContactRecord],
             status_code=status.HTTP_201_CREATED)
def add_contact_note(contact_id: UUID, payload: ContactNoteCreate,
                     service: ContactServiceDep) -> APIResponse[ContactRecord]:
    try:
        return APIResponse(message="Note added", data=service.add_note(contact_id, payload.text))
    except ContactNotFound as exc:
        raise _not_found(exc) from exc


@router.patch("/{contact_id}/notes/{note_id}", response_model=APIResponse[ContactRecord])
def update_contact_note(contact_id: UUID, note_id: UUID, payload: ContactNoteUpdate,
                        service: ContactServiceDep) -> APIResponse[ContactRecord]:
    try:
        return APIResponse(message="Note updated", data=service.update_note(contact_id, note_id, payload.text))
    except ContactNotFound as exc:
        raise _not_found(exc) from exc


@router.delete("/{contact_id}/notes/{note_id}", response_model=APIResponse[ContactRecord])
def delete_contact_note(contact_id: UUID, note_id: UUID,
                        service: ContactServiceDep) -> APIResponse[ContactRecord]:
    try:
        return APIResponse(message="Note deleted", data=service.delete_note(contact_id, note_id))
    except ContactNotFound as exc:
        raise _not_found(exc) from exc


@router.get("/{contact_id}/history", response_model=APIResponse[list[ContactHistoryEntry]])
def contact_history(contact_id: UUID, service: ContactServiceDep) -> APIResponse[list[ContactHistoryEntry]]:
    try:
        return APIResponse(data=service.history(contact_id))
    except ContactNotFound as exc:
        raise _not_found(exc) from exc
