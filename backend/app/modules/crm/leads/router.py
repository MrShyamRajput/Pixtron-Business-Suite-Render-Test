import csv
import io
import json
from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from openpyxl import load_workbook

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import StreamingResponse

from app.modules.crm.common import APIResponse
from app.modules.crm.common import AuthenticatedContext, get_authenticated_context, CRMAuditRoute
from app.modules.crm.accounts.router import AccountServiceDep
from app.modules.crm.accounts.schemas import AccountCreate
from app.modules.crm.contacts.router import ContactServiceDep
from app.modules.crm.contacts.schemas import ContactCreate
from app.modules.crm.leads.repository import InMemoryLeadRepository, LeadRepository
from app.modules.crm.leads.schemas import (
    BulkDeleteResult,
    LeadBulkDelete,
    LeadCreate,
    LeadActivity,
    LeadActivityCreate,
    LeadHistoryEntry,
    LeadAssignment,
    LeadImportResult,
    LeadConvertInput,
    LeadConversionResult,
    LeadNote,
    LeadNoteCreate,
    LeadNurtureInput,
    LeadPage,
    LeadRequalificationInput,
    LeadRecord,
    LeadStatusUpdate,
    LeadSummary,
    LeadUpdate,
)
from app.modules.crm.leads.service import LeadNotFound, LeadRuleError, LeadService
from app.modules.crm.leads.assignments import eligible_employees, validate_lead_assignments

router = APIRouter(prefix="/leads", tags=["leads"], dependencies=[Depends(get_authenticated_context)], route_class=CRMAuditRoute)
_tenant_repositories: dict[UUID, InMemoryLeadRepository] = {}


def get_lead_repository(
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
) -> LeadRepository:
    # Isolate the in-memory dev store per verified tenant. A request cannot choose its tenant.
    repository = _tenant_repositories.get(context.tenant_id)
    if repository is None:
        repository = InMemoryLeadRepository()
        _tenant_repositories[context.tenant_id] = repository
    return repository


def get_lead_service(
    repository: Annotated[LeadRepository, Depends(get_lead_repository)],
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
    request: Request,
) -> LeadService:
    return LeadService(repository, actor_id=context.user_id,
                       validate_assignment=lambda lead: validate_lead_assignments(request, context.tenant_id, lead))


LeadServiceDep = Annotated[LeadService, Depends(get_lead_service)]


@router.get("/assignee-options", response_model=APIResponse[list[dict]])
def list_lead_assignee_options(
    request: Request,
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
    kind: Literal["sales", "technical", "referral"],
) -> APIResponse[list[dict]]:
    return APIResponse(data=eligible_employees(request, context.tenant_id,
                                               "all" if kind == "referral" else kind))


def _not_found(exc: LeadNotFound) -> HTTPException:
    return HTTPException(status_code=404, detail=str(exc))


def _rule_error(exc: LeadRuleError) -> HTTPException:
    return HTTPException(status_code=422, detail=str(exc))


@router.get("/nurture", response_model=APIResponse[LeadPage])
def list_nurture_leads(
    service: LeadServiceDep,
    search: str | None = None,
    nurture_category: str | None = Query(default=None, alias="nurtureCategory"),
    assigned_to: str | None = Query(default=None, alias="assignedTo"),
    requalification_status: str | None = Query(default=None, alias="requalificationStatus"),
    sort_by: str = Query(default="followUpAt", alias="sortBy",
                         pattern="^(followUpAt|lastContactedAt|leadScore|nurtureCategory|assignedTo|createdAt|updatedAt)$"),
    sort_order: str = Query(default="asc", alias="sortOrder", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=5, le=50),
) -> APIResponse[LeadPage]:
    if limit not in {5, 10, 25, 50}:
        raise HTTPException(status_code=422, detail="limit must be one of 5, 10, 25, or 50")
    leads, total = service.list(search=search, status="Nurture", assigned_to=assigned_to,
                                nurture_category=nurture_category,
                                requalification_status=requalification_status,
                                sort_by=sort_by, sort_order=sort_order, page=page, limit=limit)
    return APIResponse(data=LeadPage(items=leads, total=total, page=page, limit=limit,
                                     pages=(total + limit - 1) // limit))


@router.get("", response_model=APIResponse[LeadPage])
def list_leads(
    service: LeadServiceDep,
    search: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    source: str | None = None,
    assigned_to: str | None = Query(default=None, alias="assignedTo"),
    follow_up_from: date | None = Query(default=None, alias="followUpFrom"),
    follow_up_to: date | None = Query(default=None, alias="followUpTo"),
    sort_by: str = Query(default="createdAt", alias="sortBy",
                         pattern="^(customerName|firstName|lastName|accountName|mobile|source|status|assignedTo|followUpAt|createdAt|updatedAt|website|opportunityAmount|referredBy)$"),
    sort_order: str = Query(default="desc", alias="sortOrder", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=5, le=50),
) -> APIResponse[LeadPage]:
    if limit not in {5, 10, 25, 50}:
        raise HTTPException(status_code=422, detail="limit must be one of 5, 10, 25, or 50")
    if follow_up_from and follow_up_to and follow_up_from > follow_up_to:
        raise HTTPException(status_code=422, detail="followUpFrom must be on or before followUpTo")
    leads, total = service.list(search=search, status=status_filter, source=source, assigned_to=assigned_to,
                                follow_up_from=follow_up_from, follow_up_to=follow_up_to,
                                sort_by=sort_by, sort_order=sort_order, page=page, limit=limit)
    return APIResponse(data=LeadPage(items=leads, total=total, page=page, limit=limit,
                                     pages=(total + limit - 1) // limit))


@router.get("/summary", response_model=APIResponse[LeadSummary])
def lead_summary(service: LeadServiceDep) -> APIResponse[LeadSummary]:
    return APIResponse(data=service.summary())


@router.get("/export", response_class=StreamingResponse)
def export_leads(
    service: LeadServiceDep,
    search: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    source: str | None = None,
    assigned_to: str | None = Query(default=None, alias="assignedTo"),
    follow_up_from: date | None = Query(default=None, alias="followUpFrom"),
    follow_up_to: date | None = Query(default=None, alias="followUpTo"),
) -> StreamingResponse:
    if follow_up_from and follow_up_to and follow_up_from > follow_up_to:
        raise HTTPException(status_code=422, detail="followUpFrom must be on or before followUpTo")
    leads, _ = service.list(search=search, status=status_filter, source=source, assigned_to=assigned_to,
                            follow_up_from=follow_up_from, follow_up_to=follow_up_to,
                            page=1, limit=50)
    # Export is not paginated; retrieve any remaining matching records.
    _, total = service.list(search=search, status=status_filter, source=source, assigned_to=assigned_to,
                            follow_up_from=follow_up_from, follow_up_to=follow_up_to,
                            page=1, limit=1)
    if total > len(leads):
        leads, _ = service.list(search=search, status=status_filter, source=source, assigned_to=assigned_to,
                                follow_up_from=follow_up_from, follow_up_to=follow_up_to,
                                page=1, limit=total)
    output = io.StringIO(newline="")
    fields = ["id", "salutation", "firstName", "lastName", "department", "mobile", "accountName", "website",
              "primaryAddress", "copyFromPrimary", "otherAddress", "emails", "description", "status", "source",
              "statusDescription", "sourceDescription", "opportunityAmount", "referredBy", "assignedTo",
              "salesAssigneeId", "technicalAssigneeId", "referredByEmployeeId", "externalReferral",
              "followUpAt", "interestedProductOrService", "qualificationOutcome", "notQualifiedReason",
              "nurtureCategory", "lastContactedAt", "nextFollowUpActivity", "leadScore",
              "requalificationStatus", "createdAt", "updatedAt"]
    writer = csv.DictWriter(output, fieldnames=fields)
    writer.writeheader()
    for lead in leads:
        row = lead.model_dump(mode="json")
        row["emails"] = ";".join(email.email for email in lead.emails)
        for address_field in ("primaryAddress", "otherAddress"):
            address = row.get(address_field)
            row[address_field] = json.dumps(address, ensure_ascii=False) if address is not None else ""
        writer.writerow({key: row.get(key, "") for key in fields})
    output.seek(0)
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=leads.csv"})


def _parse_lead_import(filename: str | None, content: bytes) -> tuple[list[str], list[LeadCreate], list[list[str]], list[dict[str, str]]]:
    if filename is None or not filename.lower().endswith((".csv", ".xlsx")):
        raise HTTPException(status_code=400, detail="Upload a CSV or XLSX file")
    if len(content) > 5_000_000:
        raise HTTPException(status_code=413, detail="Import file exceeds the 5 MB limit")
    try:
        if filename.lower().endswith(".csv"):
            reader = csv.DictReader(io.StringIO(content.decode("utf-8-sig")))
            headers = reader.fieldnames or []
            rows = list(reader)
        else:
            workbook = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
            try:
                sheet_rows = workbook.active.iter_rows(values_only=True)
                headers = [str(value).strip() if value is not None else "" for value in next(sheet_rows, ())]
                rows = [dict(zip(headers, [str(value).strip() if value is not None else "" for value in cells]))
                        for cells in sheet_rows]
            finally:
                workbook.close()
        required = {"firstName", "lastName"}
        if not required.issubset(set(headers)):
            raise ValueError("File must include firstName and lastName columns")
        parsed = []
        preview = []
        assignee_hints: list[dict[str, str]] = []
        for row in rows:
            if not any(value not in (None, "") for value in row.values()):
                continue
            values = {key: row.get(key) or None for key in LeadCreate.model_fields
                      if key in row and row.get(key) not in (None, "")}
            if isinstance(values.get("emails"), str):
                values["emails"] = [{"email": address.strip(), "primary": index == 0}
                                     for index, address in enumerate(values["emails"].split(";")) if address.strip()]
            elif "emails" not in values:
                raw_emails = row.get("email") or ""
                values["emails"] = [{"email": address.strip(), "primary": index == 0}
                                     for index, address in enumerate(raw_emails.split(";")) if address.strip()]
            for address_field in ("primaryAddress", "otherAddress"):
                if isinstance(values.get(address_field), str):
                    values[address_field] = json.loads(values[address_field])
            parsed.append(LeadCreate.model_validate(values))
            assignee_hints.append({
                "sales": str(row.get("salesAssigneeName") or row.get("salesAssignee") or "").strip(),
                "technical": str(row.get("technicalAssigneeName") or row.get("technicalAssignee") or "").strip(),
                "general": str(row.get("assignedTo") or "").strip(),
            })
            if len(preview) < 4:
                preview.append([str(row.get(header) or "") for header in headers])
    except (UnicodeDecodeError, csv.Error, ValueError):
        raise HTTPException(status_code=422, detail="Invalid import file") from None
    except Exception:
        raise HTTPException(status_code=422, detail="Invalid import row") from None
    return headers, parsed, preview, assignee_hints


def _lead_import_fingerprint(lead: LeadCreate | LeadRecord) -> str:
    """Compare every user-entered lead field; ignore generated IDs and history."""
    values = lead.model_dump(mode="json", include=set(LeadCreate.model_fields))
    return json.dumps(values, sort_keys=True, ensure_ascii=False)


@router.post("/import/preview", response_model=APIResponse[dict])
async def preview_leads_import(file: UploadFile = File(...)) -> APIResponse[dict]:
    headers, parsed, preview, _ = _parse_lead_import(file.filename, await file.read(5_000_001))
    return APIResponse(data={"headers": headers, "rows": preview, "total": len(parsed)})


@router.post("/import", response_model=APIResponse[LeadImportResult], status_code=status.HTTP_201_CREATED)
async def import_leads(
    request: Request,
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
    service: LeadServiceDep, file: UploadFile = File(...),
    sales_assignee_id: UUID = Form(..., alias="salesAssigneeId"),
    technical_assignee_id: UUID = Form(..., alias="technicalAssigneeId"),
) -> APIResponse[LeadImportResult]:
    _, parsed, _, assignee_hints = _parse_lead_import(file.filename, await file.read(5_000_001))
    sales_options = eligible_employees(request, context.tenant_id, "sales")
    technical_options = eligible_employees(request, context.tenant_id, "technical")
    sales_ids = {item["id"] if isinstance(item["id"], UUID) else UUID(str(item["id"]))
                 for item in sales_options}
    technical_ids = {item["id"] if isinstance(item["id"], UUID) else UUID(str(item["id"]))
                     for item in technical_options}
    def match_name(name: str, options: list[dict]) -> UUID | None:
        if not name:
            return None
        matches = [item["id"] if isinstance(item["id"], UUID) else UUID(str(item["id"]))
                   for item in options if item["name"].strip().casefold() == name.casefold()]
        return matches[0] if len(matches) == 1 else None
    normalized = []
    for row, hint in zip(parsed, assignee_hints):
        general = hint["general"]
        sales_from_file = (row.salesAssigneeId if row.salesAssigneeId in sales_ids else None) or match_name(hint["sales"], sales_options)
        technical_from_file = (row.technicalAssigneeId if row.technicalAssigneeId in technical_ids else None) or match_name(hint["technical"], technical_options)
        # Legacy single Assigned To is used only when it uniquely identifies one
        # eligible department employee. The other assignment uses its dropdown fallback.
        if general and not sales_from_file and not technical_from_file:
            general_sales = match_name(general, sales_options)
            general_technical = match_name(general, technical_options)
            if bool(general_sales) != bool(general_technical):
                sales_from_file, technical_from_file = general_sales, general_technical
        sales_id = sales_from_file or sales_assignee_id
        technical_id = technical_from_file or technical_assignee_id
        normalized.append(row.model_copy(update={"salesAssigneeId": sales_id,
                                                 "technicalAssigneeId": technical_id}))
    parsed = normalized
    existing = {_lead_import_fingerprint(record) for record in service.repository.list()
                if record.archivedAt is None}
    records = []
    skipped = 0
    for data in parsed:
        fingerprint = _lead_import_fingerprint(data)
        if fingerprint in existing:
            skipped += 1
            continue
        records.append(service.create(data))
        existing.add(fingerprint)
    return APIResponse(message="Leads imported", data=LeadImportResult(
        imported=len(records), skippedDuplicates=skipped, leads=records))


@router.post("", response_model=APIResponse[LeadRecord], status_code=status.HTTP_201_CREATED)
def create_lead(payload: LeadCreate, service: LeadServiceDep) -> APIResponse[LeadRecord]:
    try:
        return APIResponse(message="Lead created", data=service.create(payload))
    except LeadRuleError as exc:
        raise _rule_error(exc) from exc


@router.post("/{lead_id}/nurture", response_model=APIResponse[LeadRecord])
def move_lead_to_nurture(lead_id: UUID, payload: LeadNurtureInput,
                         service: LeadServiceDep) -> APIResponse[LeadRecord]:
    try:
        return APIResponse(message="Lead moved to Nurture", data=service.move_to_nurture(lead_id, payload))
    except LeadNotFound as exc:
        raise _not_found(exc) from exc
    except LeadRuleError as exc:
        raise _rule_error(exc) from exc


@router.post("/{lead_id}/requalify", response_model=APIResponse[LeadRecord])
def requalify_lead(lead_id: UUID, payload: LeadRequalificationInput,
                   service: LeadServiceDep) -> APIResponse[LeadRecord]:
    try:
        return APIResponse(message="Nurture lead requalification recorded",
                           data=service.requalify(lead_id, payload))
    except LeadNotFound as exc:
        raise _not_found(exc) from exc
    except LeadRuleError as exc:
        raise _rule_error(exc) from exc


@router.get("/{lead_id}", response_model=APIResponse[LeadRecord])
def get_lead(lead_id: UUID, service: LeadServiceDep) -> APIResponse[LeadRecord]:
    try:
        return APIResponse(data=service.get(lead_id))
    except LeadNotFound as exc:
        raise _not_found(exc) from exc


@router.patch("/{lead_id}", response_model=APIResponse[LeadRecord])
def update_lead(lead_id: UUID, payload: LeadUpdate, service: LeadServiceDep) -> APIResponse[LeadRecord]:
    try:
        return APIResponse(message="Lead updated", data=service.update(lead_id, payload))
    except LeadNotFound as exc:
        raise _not_found(exc) from exc
    except LeadRuleError as exc:
        raise _rule_error(exc) from exc


@router.delete("/{lead_id}", response_model=APIResponse[BulkDeleteResult])
def delete_lead(lead_id: UUID, service: LeadServiceDep) -> APIResponse[BulkDeleteResult]:
    deleted, missing = service.delete_many([lead_id])
    return APIResponse(message="Lead deletion processed", data=BulkDeleteResult(deletedIds=deleted,
                                                                                  notFoundIds=missing))


@router.patch("/{lead_id}/assign", response_model=APIResponse[LeadRecord])
def assign_lead(lead_id: UUID, payload: LeadAssignment, service: LeadServiceDep) -> APIResponse[LeadRecord]:
    try:
        return APIResponse(message="Lead assigned", data=service.assign(lead_id, payload.assignedTo))
    except LeadNotFound as exc:
        raise _not_found(exc) from exc


@router.patch("/{lead_id}/status", response_model=APIResponse[LeadRecord])
def update_lead_status(lead_id: UUID, payload: LeadStatusUpdate, service: LeadServiceDep) -> APIResponse[LeadRecord]:
    try:
        return APIResponse(message="Lead status updated", data=service.update_status(lead_id, payload.status))
    except LeadNotFound as exc:
        raise _not_found(exc) from exc
    except LeadRuleError as exc:
        raise _rule_error(exc) from exc


@router.post("/{lead_id}/convert", response_model=APIResponse[LeadConversionResult])
def convert_lead(lead_id: UUID, payload: LeadConvertInput,
                 service: LeadServiceDep, accounts: AccountServiceDep,
                 contacts: ContactServiceDep) -> APIResponse[LeadConversionResult]:
    try:
        lead = service.get(lead_id)
    except LeadNotFound as exc:
        raise _not_found(exc) from exc
    if lead.status.casefold() != "qualified":
        raise HTTPException(status_code=409, detail="Only a Qualified lead can be converted to Account and Contact")

    account = None
    account_created = False
    if payload.convertAccount:
        name = (lead.accountName or f"{lead.firstName} {lead.lastName}").strip()
        account = next((item for item in accounts.repository.list()
                        if item.archivedAt is None and item.name.casefold() == name.casefold()), None)
        if account is None:
            account_data = AccountCreate(name=name, type="Prospect", phone=lead.mobile,
                                         country=lead.primaryAddress.country if lead.primaryAddress else None,
                                         website=lead.website, assignedTo=lead.assignedTo)
            account = accounts.create(account_data)
            account_created = True

    contact = None
    contact_created = False
    if payload.convertContact:
        lead_emails = {entry.email.casefold() for entry in lead.emails}
        contact = next((item for item in contacts.repository.list()
                        if item.archivedAt is None and (
                            any(entry.email.casefold() in lead_emails for entry in item.emails)
                            if lead_emails else
                            item.firstName.casefold() == lead.firstName.casefold()
                            and item.lastName.casefold() == lead.lastName.casefold()
                            and bool(lead.mobile) and item.mobile == lead.mobile)), None)
        if contact is None:
            contact_data = ContactCreate(
                salutation=lead.salutation, firstName=lead.firstName,
                lastName=lead.lastName, mobile=lead.mobile, department=lead.department,
                accountId=account.id if account else None,
                emails=[entry.model_dump() for entry in lead.emails],
                primaryAddress=lead.primaryAddress.model_dump() if lead.primaryAddress else None,
                otherAddress=lead.otherAddress.model_dump() if lead.otherAddress else None,
                assignedTo=lead.assignedTo, leadSource=lead.source, notes=lead.notes,
            )
            contact = contacts.create(contact_data)
            contact_created = True
        if account is not None:
            accounts.link_contacts(account.id, [contact.id])

    try:
        converted = service.mark_converted(lead_id, account_id=account.id if account else None,
                                           contact_id=contact.id if contact else None)
    except LeadRuleError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return APIResponse(message="Lead converted", data=LeadConversionResult(
        lead=converted, accountId=account.id if account else None,
        contactId=contact.id if contact else None,
        accountCreated=account_created, contactCreated=contact_created))


@router.delete("", response_model=APIResponse[BulkDeleteResult])
def delete_leads(payload: LeadBulkDelete, service: LeadServiceDep) -> APIResponse[BulkDeleteResult]:
    deleted, missing = service.delete_many(payload.ids)
    return APIResponse(message="Lead deletion processed", data=BulkDeleteResult(deletedIds=deleted, notFoundIds=missing))


@router.post("/{lead_id}/notes", response_model=APIResponse[LeadRecord], status_code=status.HTTP_201_CREATED)
def add_lead_note(lead_id: UUID, payload: LeadNoteCreate, service: LeadServiceDep) -> APIResponse[LeadRecord]:
    try:
        return APIResponse(message="Note added", data=service.add_note(lead_id, payload.text))
    except LeadNotFound as exc:
        raise _not_found(exc) from exc


@router.get("/{lead_id}/notes", response_model=APIResponse[list[LeadNote]])
def get_lead_notes(lead_id: UUID, service: LeadServiceDep) -> APIResponse[list[LeadNote]]:
    try:
        return APIResponse(data=service.notes(lead_id))
    except LeadNotFound as exc:
        raise _not_found(exc) from exc


@router.get("/{lead_id}/activities", response_model=APIResponse[list[LeadActivity]])
def lead_activities(lead_id: UUID, service: LeadServiceDep) -> APIResponse[list[LeadActivity]]:
    try:
        return APIResponse(data=service.activities(lead_id))
    except LeadNotFound as exc:
        raise _not_found(exc) from exc


@router.post("/{lead_id}/activities", response_model=APIResponse[LeadActivity],
             status_code=status.HTTP_201_CREATED)
def add_lead_activity(lead_id: UUID, payload: LeadActivityCreate,
                      service: LeadServiceDep) -> APIResponse[LeadActivity]:
    try:
        activity = service.add_activity(lead_id, payload)
        return APIResponse(message="Lead activity recorded", data=activity)
    except LeadNotFound as exc:
        raise _not_found(exc) from exc


@router.delete("/{lead_id}/notes/{note_id}", response_model=APIResponse[LeadRecord])
def delete_lead_note(lead_id: UUID, note_id: UUID, service: LeadServiceDep) -> APIResponse[LeadRecord]:
    try:
        return APIResponse(message="Note deleted", data=service.delete_note(lead_id, note_id))
    except LeadNotFound as exc:
        raise _not_found(exc) from exc


@router.get("/{lead_id}/history", response_model=APIResponse[list[LeadHistoryEntry]])
def lead_history(lead_id: UUID, service: LeadServiceDep) -> APIResponse[list[LeadHistoryEntry]]:
    try:
        return APIResponse(data=service.history(lead_id))
    except LeadNotFound as exc:
        raise _not_found(exc) from exc
