import csv
import io
from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import StreamingResponse

from app.modules.crm.common import APIResponse
from app.modules.crm.common import AuthenticatedContext, get_authenticated_context, CRMAuditRoute
from app.modules.crm.opportunities.repository import InMemoryOpportunityRepository, OpportunityRepository
from app.modules.crm.opportunities.schemas import (
    BulkDeleteResult,
    OpportunityBulkDelete,
    OpportunityCreate,
    OpportunityImportResult,
    OpportunityPage,
    OpportunityRecord,
    OpportunityStage,
    OpportunityStageUpdate,
    OpportunitySummary,
    OpportunityUpdate,
)
from app.modules.crm.opportunities.service import (
    OpportunityAccountNotFound,
    OpportunityLeadNotFound,
    OpportunityLeadRuleError,
    OpportunityNotFound,
    OpportunityService,
    OpportunitySummaryUndefined,
)
from app.modules.crm.accounts.repository import AccountRepository
from app.modules.crm.accounts.router import get_account_repository
from app.modules.crm.leads.repository import LeadRepository
from app.modules.crm.leads.router import get_lead_repository
from app.modules.auth.dependencies import get_current_user
from app.modules.auth.models import User

router = APIRouter(prefix="/opportunities", tags=["opportunities"], dependencies=[Depends(get_authenticated_context)], route_class=CRMAuditRoute)
_tenant_repositories: dict[UUID, InMemoryOpportunityRepository] = {}


def get_opportunity_repository(
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
) -> OpportunityRepository:
    repository = _tenant_repositories.get(context.tenant_id)
    if repository is None:
        repository = InMemoryOpportunityRepository()
        _tenant_repositories[context.tenant_id] = repository
    return repository


def get_opportunity_service(
    repository: Annotated[OpportunityRepository, Depends(get_opportunity_repository)],
    accounts: Annotated[AccountRepository, Depends(get_account_repository)],
    leads: Annotated[LeadRepository, Depends(get_lead_repository)],
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
) -> OpportunityService:
    return OpportunityService(repository, actor_id=context.user_id, accounts=accounts, leads=leads)


OpportunityServiceDep = Annotated[OpportunityService, Depends(get_opportunity_service)]


def _not_found(exc: OpportunityNotFound) -> HTTPException:
    return HTTPException(status_code=404, detail=str(exc))


def _check_limit(limit: int) -> None:
    if limit not in {5, 10, 25, 50}:
        raise HTTPException(status_code=422, detail="limit must be one of 5, 10, 25, or 50")


@router.get("", response_model=APIResponse[OpportunityPage])
def list_opportunities(
    service: OpportunityServiceDep,
    search: str | None = None,
    stage: OpportunityStage | None = None,
    account_id: UUID | None = Query(default=None, alias="accountId"),
    assigned_to: str | None = Query(default=None, alias="assignedTo"),
    opportunity_type: str | None = Query(default=None, alias="type"),
    lead_source: str | None = Query(default=None, alias="leadSource"),
    campaign: str | None = None,
    close_date_from: date | None = Query(default=None, alias="closeDateFrom"),
    close_date_to: date | None = Query(default=None, alias="closeDateTo"),
    sort_by: str = Query(default="createdAt", alias="sortBy",
                         pattern="^(opportunityName|accountName|accountId|currency|amount|closeDate|stage|type|leadSource|campaign|assignedTo|createdAt|updatedAt)$"),
    sort_order: str = Query(default="desc", alias="sortOrder", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=5, le=50),
) -> APIResponse[OpportunityPage]:
    _check_limit(limit)
    if close_date_from and close_date_to and close_date_from > close_date_to:
        raise HTTPException(status_code=422, detail="closeDateFrom must be on or before closeDateTo")
    opportunities, total = service.list(search=search, stage=stage, account_id=account_id,
                                       assigned_to=assigned_to, opportunity_type=opportunity_type,
                                       lead_source=lead_source, campaign=campaign,
                                       close_date_from=close_date_from,
                                       close_date_to=close_date_to, sort_by=sort_by,
                                       sort_order=sort_order, page=page, limit=limit)
    return APIResponse(data=OpportunityPage(items=opportunities, total=total, page=page, limit=limit,
                                            pages=(total + limit - 1) // limit))


@router.get("/summary", response_model=APIResponse[OpportunitySummary])
def opportunity_summary(service: OpportunityServiceDep) -> APIResponse[OpportunitySummary]:
    try:
        return APIResponse(data=service.summary())
    except OpportunitySummaryUndefined as exc:
        raise HTTPException(status_code=501, detail=str(exc)) from exc


@router.get("/export", response_class=StreamingResponse)
def export_opportunities(
    service: OpportunityServiceDep,
    search: str | None = None,
    stage: OpportunityStage | None = None,
    account_id: UUID | None = Query(default=None, alias="accountId"),
    assigned_to: str | None = Query(default=None, alias="assignedTo"),
    opportunity_type: str | None = Query(default=None, alias="type"),
    lead_source: str | None = Query(default=None, alias="leadSource"),
    campaign: str | None = None,
    close_date_from: date | None = Query(default=None, alias="closeDateFrom"),
    close_date_to: date | None = Query(default=None, alias="closeDateTo"),
) -> StreamingResponse:
    if close_date_from and close_date_to and close_date_from > close_date_to:
        raise HTTPException(status_code=422, detail="closeDateFrom must be on or before closeDateTo")
    filters = dict(search=search, stage=stage, account_id=account_id, assigned_to=assigned_to,
                   opportunity_type=opportunity_type, lead_source=lead_source,
                   campaign=campaign,
                   close_date_from=close_date_from, close_date_to=close_date_to, page=1, limit=50)
    opportunities, total = service.list(**filters)
    if total > len(opportunities):
        opportunities, _ = service.list(**(filters | {"limit": total}))
    fields = ["id", "opportunityCode", "opportunityName", "sourceLeadId", "sourceLeadCode",
              "accountId", "accountName", "currency", "amount", "closeDate", "stage", "type",
              "leadSource", "campaign", "assignedTo", "description", "createdAt", "updatedAt"]
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=fields)
    writer.writeheader()
    for opportunity in opportunities:
        row = opportunity.model_dump(mode="json")
        writer.writerow({field: row.get(field, "") for field in fields})
    output.seek(0)
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=opportunities.csv"})


@router.post("/import", response_model=APIResponse[OpportunityImportResult],
             status_code=status.HTTP_201_CREATED)
async def import_opportunities(service: OpportunityServiceDep,
                              file: UploadFile = File(...)) -> APIResponse[OpportunityImportResult]:
    if file.filename is None or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Upload a CSV file")
    try:
        text = (await file.read()).decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text))
        required = {"opportunityName", "accountName", "currency", "amount", "closeDate", "stage"}
        if not reader.fieldnames or not required.issubset(reader.fieldnames):
            raise ValueError("CSV must include opportunityName, accountName, currency, amount, closeDate, and stage columns")
        parsed = []
        for row in reader:
            values = {key: row.get(key) or None for key in OpportunityCreate.model_fields
                      if key in row and row.get(key) not in (None, "")}
            parsed.append(OpportunityCreate.model_validate(values))
    except (UnicodeDecodeError, csv.Error, ValueError) as exc:
        raise HTTPException(status_code=422, detail="Invalid CSV") from exc
    except Exception as exc:
        raise HTTPException(status_code=422, detail="Invalid CSV row") from exc
    try:
        records = [service.create(data) for data in parsed]
    except (OpportunityAccountNotFound, OpportunityLeadNotFound) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except OpportunityLeadRuleError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return APIResponse(message="Opportunities imported",
                       data=OpportunityImportResult(imported=len(records), opportunities=records))


@router.post("", response_model=APIResponse[OpportunityRecord], status_code=status.HTTP_201_CREATED)
def create_opportunity(payload: OpportunityCreate,
                       service: OpportunityServiceDep) -> APIResponse[OpportunityRecord]:
    try:
        return APIResponse(message="Opportunity created", data=service.create(payload))
    except OpportunityAccountNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except OpportunityLeadNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except OpportunityLeadRuleError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.get("/{opportunity_id}", response_model=APIResponse[OpportunityRecord])
def get_opportunity(opportunity_id: UUID, service: OpportunityServiceDep) -> APIResponse[OpportunityRecord]:
    try:
        return APIResponse(data=service.get(opportunity_id))
    except OpportunityNotFound as exc:
        raise _not_found(exc) from exc


@router.put("/{opportunity_id}", response_model=APIResponse[OpportunityRecord])
def update_opportunity(opportunity_id: UUID, payload: OpportunityUpdate,
                       service: OpportunityServiceDep) -> APIResponse[OpportunityRecord]:
    try:
        return APIResponse(message="Opportunity updated", data=service.update(opportunity_id, payload))
    except OpportunityNotFound as exc:
        raise _not_found(exc) from exc
    except OpportunityAccountNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except OpportunityLeadNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except OpportunityLeadRuleError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.patch("/{opportunity_id}/stage", response_model=APIResponse[OpportunityRecord])
async def update_opportunity_stage(opportunity_id: UUID, payload: OpportunityStageUpdate,
                             service: OpportunityServiceDep, request: Request,
                             user: User = Depends(get_current_user)) -> APIResponse[OpportunityRecord]:
    try:
        record = service.update_stage(opportunity_id, payload.stage)
        if payload.stage == OpportunityStage.CLOSED_WON:
            from app.modules.planning.handoff import on_crm_opportunity_stage
            await on_crm_opportunity_stage(request, user, record)
        return APIResponse(message="Opportunity stage updated", data=record)
    except OpportunityNotFound as exc:
        raise _not_found(exc) from exc


@router.delete("", response_model=APIResponse[BulkDeleteResult])
def delete_opportunities(payload: OpportunityBulkDelete,
                         service: OpportunityServiceDep) -> APIResponse[BulkDeleteResult]:
    deleted, missing = service.delete_many(payload.ids)
    return APIResponse(message="Opportunity deletion processed",
                       data=BulkDeleteResult(deletedIds=deleted, notFoundIds=missing))
