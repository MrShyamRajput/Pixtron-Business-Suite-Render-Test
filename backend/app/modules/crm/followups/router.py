from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.modules.crm.common import APIResponse
from app.modules.crm.common import AuthenticatedContext, get_authenticated_context, CRMAuditRoute
from app.modules.crm.followups.repository import FollowUpRepository, InMemoryFollowUpRepository
from app.modules.crm.followups.schemas import (
    BulkDeleteResult,
    FollowUpAssignment,
    FollowUpBulkDelete,
    FollowUpComplete,
    FollowUpCreate,
    FollowUpPage,
    FollowUpRecord,
    FollowUpReschedule,
    FollowUpSummary,
    FollowUpTab,
    FollowUpUpdate,
    RelatedRecordType,
)
from app.modules.crm.followups.service import FollowUpLocked, FollowUpNotFound, FollowUpService

router = APIRouter(prefix="/follow-ups", tags=["follow-ups"], dependencies=[Depends(get_authenticated_context)], route_class=CRMAuditRoute)
_tenant_repositories: dict[UUID, InMemoryFollowUpRepository] = {}


def get_follow_up_repository(
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
) -> FollowUpRepository:
    repository = _tenant_repositories.get(context.tenant_id)
    if repository is None:
        repository = InMemoryFollowUpRepository()
        _tenant_repositories[context.tenant_id] = repository
    return repository


def get_follow_up_service(
    repository: Annotated[FollowUpRepository, Depends(get_follow_up_repository)],
    context: Annotated[AuthenticatedContext, Depends(get_authenticated_context)],
) -> FollowUpService:
    return FollowUpService(repository, actor_id=context.user_id)


FollowUpServiceDep = Annotated[FollowUpService, Depends(get_follow_up_service)]


def _not_found(exc: FollowUpNotFound) -> HTTPException:
    return HTTPException(status_code=404, detail=str(exc))


def _locked(exc: FollowUpLocked) -> HTTPException:
    return HTTPException(status_code=409, detail=str(exc))


def _check_limit(limit: int) -> None:
    if limit not in {5, 10, 25, 50}:
        raise HTTPException(status_code=422, detail="limit must be one of 5, 10, 25, or 50")


@router.get("", response_model=APIResponse[FollowUpPage])
def list_follow_ups(
    service: FollowUpServiceDep,
    tab: FollowUpTab = Query(default=FollowUpTab.ALL),
    search: str | None = None,
    types: list[str] | None = Query(default=None, alias="types[]"),
    status_filter: str | None = Query(default=None, alias="status"),
    assigned_to: str | None = Query(default=None, alias="assignedTo"),
    reminder: str | None = None,
    related_record_type: RelatedRecordType | None = Query(default=None, alias="relatedRecordType"),
    related_record_id: UUID | None = Query(default=None, alias="relatedRecordId"),
    start_date: date | None = Query(default=None, alias="startDate"),
    end_date: date | None = Query(default=None, alias="endDate"),
    sort_by: str = Query(default="createdAt", alias="sortBy",
                         pattern="^(customerName|companyName|title|type|date|time|assignedTo|status|createdAt|updatedAt)$"),
    sort_order: str = Query(default="desc", alias="sortOrder", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=5, le=50),
) -> APIResponse[FollowUpPage]:
    _check_limit(limit)
    if (related_record_type is None) != (related_record_id is None):
        raise HTTPException(status_code=422,
                            detail="relatedRecordType and relatedRecordId must be supplied together")
    if start_date and end_date and start_date > end_date:
        raise HTTPException(status_code=422, detail="startDate must be on or before endDate")
    items, total = service.list(tab=tab, search=search, types=types, status=status_filter,
                               assigned_to=assigned_to, reminder=reminder,
                               related_record_type=related_record_type, related_record_id=related_record_id,
                               start_date=start_date,
                               end_date=end_date, sort_by=sort_by, sort_order=sort_order,
                               page=page, limit=limit)
    return APIResponse(data=FollowUpPage(items=items, total=total, page=page, limit=limit,
                                         pages=(total + limit - 1) // limit))


@router.get("/summary", response_model=APIResponse[FollowUpSummary])
def follow_up_summary(service: FollowUpServiceDep) -> APIResponse[FollowUpSummary]:
    return APIResponse(data=service.summary())


@router.get("/reminders", response_model=APIResponse[list[FollowUpRecord]])
def list_pending_reminders(service: FollowUpServiceDep) -> APIResponse[list[FollowUpRecord]]:
    return APIResponse(data=service.reminders())


@router.get("/overdue", response_model=APIResponse[list[FollowUpRecord]])
def list_overdue_follow_ups(service: FollowUpServiceDep) -> APIResponse[list[FollowUpRecord]]:
    return APIResponse(data=service.overdue())


@router.post("", response_model=APIResponse[FollowUpRecord], status_code=status.HTTP_201_CREATED)
def create_follow_up(payload: FollowUpCreate, service: FollowUpServiceDep) -> APIResponse[FollowUpRecord]:
    return APIResponse(message="Follow-up scheduled", data=service.create(payload))


@router.get("/{follow_up_id}", response_model=APIResponse[FollowUpRecord])
def get_follow_up(follow_up_id: UUID, service: FollowUpServiceDep) -> APIResponse[FollowUpRecord]:
    try:
        return APIResponse(data=service.get(follow_up_id))
    except FollowUpNotFound as exc:
        raise _not_found(exc) from exc


@router.patch("/{follow_up_id}", response_model=APIResponse[FollowUpRecord])
def update_follow_up(follow_up_id: UUID, payload: FollowUpUpdate,
                     service: FollowUpServiceDep) -> APIResponse[FollowUpRecord]:
    try:
        return APIResponse(message="Follow-up updated", data=service.update(follow_up_id, payload))
    except FollowUpNotFound as exc:
        raise _not_found(exc) from exc
    except FollowUpLocked as exc:
        raise _locked(exc) from exc


@router.patch("/{follow_up_id}/assign", response_model=APIResponse[FollowUpRecord])
def assign_follow_up(follow_up_id: UUID, payload: FollowUpAssignment,
                     service: FollowUpServiceDep) -> APIResponse[FollowUpRecord]:
    try:
        return APIResponse(message="Follow-up assigned", data=service.assign(follow_up_id, payload))
    except FollowUpNotFound as exc:
        raise _not_found(exc) from exc
    except FollowUpLocked as exc:
        raise _locked(exc) from exc


@router.patch("/{follow_up_id}/reschedule", response_model=APIResponse[FollowUpRecord])
def reschedule_follow_up(follow_up_id: UUID, payload: FollowUpReschedule,
                         service: FollowUpServiceDep) -> APIResponse[FollowUpRecord]:
    try:
        return APIResponse(message="Follow-up rescheduled", data=service.reschedule(follow_up_id, payload))
    except FollowUpNotFound as exc:
        raise _not_found(exc) from exc
    except FollowUpLocked as exc:
        raise _locked(exc) from exc


@router.patch("/{follow_up_id}/complete", response_model=APIResponse[FollowUpRecord])
def complete_follow_up(follow_up_id: UUID, payload: FollowUpComplete,
                       service: FollowUpServiceDep) -> APIResponse[FollowUpRecord]:
    try:
        return APIResponse(message="Follow-up completed", data=service.complete(follow_up_id, payload))
    except FollowUpNotFound as exc:
        raise _not_found(exc) from exc
    except FollowUpLocked as exc:
        raise _locked(exc) from exc


@router.delete("/{follow_up_id}", response_model=APIResponse[FollowUpRecord])
def cancel_follow_up(follow_up_id: UUID, service: FollowUpServiceDep) -> APIResponse[FollowUpRecord]:
    try:
        return APIResponse(message="Follow-up cancelled", data=service.cancel(follow_up_id))
    except FollowUpNotFound as exc:
        raise _not_found(exc) from exc
    except FollowUpLocked as exc:
        raise _locked(exc) from exc


@router.delete("", response_model=APIResponse[BulkDeleteResult])
def cancel_follow_ups(payload: FollowUpBulkDelete,
                      service: FollowUpServiceDep) -> APIResponse[BulkDeleteResult]:
    try:
        cancelled, missing = service.cancel_many(payload.ids)
    except FollowUpLocked as exc:
        raise _locked(exc) from exc
    return APIResponse(message="Follow-up cancellation processed",
                       data=BulkDeleteResult(cancelledIds=cancelled, notFoundIds=missing))
