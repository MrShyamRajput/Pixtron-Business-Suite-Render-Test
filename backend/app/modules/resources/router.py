from typing import Annotated, Generic, TypeVar
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ValidationError

from app.modules.auth.api_security import AuthRoute
from app.modules.auth.coordination import coordinate_auth
from app.modules.auth.dependencies import get_current_user
from app.modules.auth.models import User
from app.modules.resources.allocation.schemas import (
    AllocationIssue, AllocationPage, AllocationRecord, AllocationReturn,
    AllocationStatus, AllocationTransfer, AssigneeType,
)
from app.modules.resources.allocation.service import AllocationService
from app.modules.resources.availability.service import AvailabilityService
from app.modules.resources.errors import ResourceConflict, ResourceNotFound, ResourceRuleError
from app.modules.resources.repository import (
    InMemoryAllocationRepository, InMemoryAvailabilityRepository, InMemoryResourceRepository,
)
from app.modules.resources.resources.schemas import (
    AvailabilityEvent, ResourceAvailability, ResourceCategory, ResourceCreate,
    ResourcePage, ResourceRecord, ResourceStatus, ResourceStatusUpdate, ResourceUpdate,
)
from app.modules.resources.resources.service import ResourceService
from app.modules.settings.dependencies import resolve_permission
from app.modules.settings.models import DataScope
from app.modules.settings.scopes import ResourceScope, active_membership


Record = TypeVar("Record")


class ResourcesResponse(BaseModel, Generic[Record]):
    success: bool = True
    message: str = "Success"
    data: Record


class ResourcesMutationRoute(AuthRoute):
    def record_failure(self, request: Request):
        # The route wrapper records each mutation once, including validation failures.
        pass

    def get_route_handler(self):
        handler = super().get_route_handler()
        if self.methods == {"GET"}:
            return handler
        feature = ("allocation" if "/allocations" in self.path else
                   "availability" if "/availability" in self.path else "inventory")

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
                if target is None and "resource_id" in request.path_params:
                    try:
                        target = UUID(str(request.path_params["resource_id"]))
                    except ValueError:
                        pass
                if target is None and actor is not None and "allocation_id" in request.path_params:
                    try:
                        allocation_id = UUID(str(request.path_params["allocation_id"]))
                        allocation = request.app.state.resources_repository.for_tenant(
                            actor.tenant_id).allocations.get(allocation_id)
                        target = allocation.resourceId if allocation else None
                    except ValueError:
                        pass
                request.app.state.audit_service.record(
                    action=f"resources.{self.name}",
                    outcome="success" if status < 400 else "failure",
                    actor_id=actor.id if actor else None,
                    tenant_id=actor.tenant_id if actor else None,
                    module="resources", feature=feature,
                    resource_type="resource", resource_id=target,
                    metadata={"http_status": status},
                )

        return audited


router = APIRouter(route_class=ResourcesMutationRoute, tags=["Resources"])
Actor = Annotated[User, Depends(get_current_user)]


def _service(request: Request, actor: User, feature: str, action: str):
    access = resolve_permission(request, actor, ("resources", feature, action))
    if DataScope.COMPANY not in access.scopes:
        raise HTTPException(403, "Company scope required")
    access.require(ResourceScope(tenant_id=actor.tenant_id))
    store = request.app.state.resources_repository.for_tenant(actor.tenant_id)
    if feature == "inventory":
        return ResourceService(InMemoryResourceRepository(store))
    if feature == "allocation":
        return AllocationService(InMemoryAllocationRepository(store))
    return AvailabilityService(InMemoryAvailabilityRepository(store))


def _assignee_target(request: Request, actor: User, payload: AllocationIssue | AllocationTransfer):
    try:
        directory = request.app.state.settings_service.hr
        if payload.assigneeType == AssigneeType.EMPLOYEE:
            membership = active_membership(directory, actor.tenant_id, payload.assigneeId)
        else:
            membership = directory.get_team(actor.tenant_id, payload.assigneeId) if directory else None
            if membership is not None and (
                membership.tenant_id != actor.tenant_id or membership.team_id != payload.assigneeId
                or not membership.active
            ):
                membership = None
    except Exception:
        membership = None
    if membership is None:
        raise HTTPException(403, "Active assignee relationship could not be verified")


def _domain(operation, *args, **kwargs):
    try:
        return operation(*args, **kwargs)
    except ResourceNotFound:
        raise HTTPException(404, "Resource not found") from None
    except ResourceConflict:
        raise HTTPException(409, "Resource conflict") from None
    except (ValueError, ValidationError, ResourceRuleError):
        raise HTTPException(422, "Invalid resource operation") from None


@router.get("/resources", response_model=ResourcesResponse[ResourcePage])
@coordinate_auth
def list_resources(
    request: Request, actor: Actor, search: Annotated[str | None, Query(max_length=200)] = None,
    category: ResourceCategory | None = None,
    status: ResourceStatus | None = None,
    location: Annotated[str | None, Query(max_length=160)] = None,
    includeArchived: bool = False, sortBy: str = "createdAt",
    sortOrder: Annotated[str, Query(pattern="^(asc|desc)$")] = "desc",
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
):
    service = _service(request, actor, "inventory", "list")
    rows, total = _domain(
        service.list, search=search, category=category, status=status, location=location,
        include_archived=includeArchived, sort_by=sortBy, sort_order=sortOrder,
        page=page, limit=limit,
    )
    return ResourcesResponse(data=ResourcePage(
        items=rows, total=total, page=page, limit=limit, pages=(total + limit - 1) // limit,
    ))


@router.post("/resources", status_code=201, response_model=ResourcesResponse[ResourceRecord])
@coordinate_auth
def create_resource(request: Request, actor: Actor, payload: ResourceCreate):
    service = _service(request, actor, "inventory", "create")
    row = _domain(service.create, payload)
    request.state.audit_target_id = row.id
    return ResourcesResponse(message="Resource registered", data=row)


@router.get("/resources/{resource_id}", response_model=ResourcesResponse[ResourceRecord])
@coordinate_auth
def get_resource(request: Request, actor: Actor, resource_id: UUID):
    return ResourcesResponse(data=_domain(
        _service(request, actor, "inventory", "read").get, resource_id,
    ))


@router.patch("/resources/{resource_id}", response_model=ResourcesResponse[ResourceRecord])
@coordinate_auth
def update_resource(request: Request, actor: Actor, resource_id: UUID, payload: ResourceUpdate):
    row = _domain(_service(request, actor, "inventory", "update").update, resource_id, payload)
    return ResourcesResponse(message="Resource updated", data=row)


@router.delete("/resources/{resource_id}", response_model=ResourcesResponse[ResourceRecord])
@coordinate_auth
def archive_resource(request: Request, actor: Actor, resource_id: UUID):
    row = _domain(_service(request, actor, "inventory", "archive").archive, resource_id)
    return ResourcesResponse(message="Resource archived", data=row)


@router.get("/resources/{resource_id}/availability", response_model=ResourcesResponse[ResourceAvailability])
@coordinate_auth
def check_availability(request: Request, actor: Actor, resource_id: UUID):
    return ResourcesResponse(data=_domain(
        _service(request, actor, "availability", "read").check, resource_id,
    ))


@router.patch("/resources/{resource_id}/availability", response_model=ResourcesResponse[ResourceAvailability])
@coordinate_auth
def update_availability(
    request: Request, actor: Actor, resource_id: UUID, payload: ResourceStatusUpdate,
):
    row = _domain(_service(request, actor, "availability", "change").update, resource_id, payload)
    return ResourcesResponse(message="Resource availability updated", data=row)


@router.get("/resources/{resource_id}/availability/history",
            response_model=ResourcesResponse[list[AvailabilityEvent]])
@coordinate_auth
def availability_history(request: Request, actor: Actor, resource_id: UUID):
    return ResourcesResponse(data=_domain(
        _service(request, actor, "availability", "history").history, resource_id,
    ))


@router.post("/resources/{resource_id}/allocations", status_code=201,
             response_model=ResourcesResponse[AllocationRecord])
@coordinate_auth
def issue_resource(request: Request, actor: Actor, resource_id: UUID, payload: AllocationIssue):
    service = _service(request, actor, "allocation", "issue")
    _assignee_target(request, actor, payload)
    row = _domain(service.issue, resource_id, payload)
    request.state.audit_target_id = resource_id
    return ResourcesResponse(message="Resource issued", data=row)


@router.get("/resources/{resource_id}/allocations",
            response_model=ResourcesResponse[list[AllocationRecord]])
@coordinate_auth
def resource_allocation_history(request: Request, actor: Actor, resource_id: UUID):
    return ResourcesResponse(data=_domain(
        _service(request, actor, "allocation", "history").for_resource, resource_id,
    ))


@router.get("/allocations", response_model=ResourcesResponse[AllocationPage])
@coordinate_auth
def list_allocations(
    request: Request, actor: Actor,
    resource_id: UUID | None = Query(default=None, alias="resourceId"),
    assignee_type: AssigneeType | None = Query(default=None, alias="assigneeType"),
    assignee_id: UUID | None = Query(default=None, alias="assigneeId"),
    status_filter: AllocationStatus | None = Query(default=None, alias="status"),
    sort_order: str = Query(default="desc", alias="sortOrder", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
):
    service = _service(request, actor, "allocation", "list")
    rows, total = _domain(
        service.list, resource_id=resource_id, assignee_type=assignee_type,
        assignee_id=assignee_id, status=status_filter, sort_order=sort_order,
        page=page, limit=limit,
    )
    return ResourcesResponse(data=AllocationPage(
        items=rows, total=total, page=page, limit=limit, pages=(total + limit - 1) // limit,
    ))


@router.get("/allocations/{allocation_id}", response_model=ResourcesResponse[AllocationRecord])
@coordinate_auth
def get_allocation(request: Request, actor: Actor, allocation_id: UUID):
    return ResourcesResponse(data=_domain(
        _service(request, actor, "allocation", "read").get, allocation_id,
    ))


@router.post("/allocations/{allocation_id}/return",
             response_model=ResourcesResponse[AllocationRecord])
@coordinate_auth
def return_resource(request: Request, actor: Actor, allocation_id: UUID, payload: AllocationReturn):
    row = _domain(_service(request, actor, "allocation", "return").return_resource,
                  allocation_id, payload)
    request.state.audit_target_id = row.resourceId
    return ResourcesResponse(message="Resource returned", data=row)


@router.post("/allocations/{allocation_id}/transfer",
             response_model=ResourcesResponse[AllocationRecord])
@coordinate_auth
def transfer_resource(request: Request, actor: Actor, allocation_id: UUID, payload: AllocationTransfer):
    service = _service(request, actor, "allocation", "transfer")
    _assignee_target(request, actor, payload)
    row = _domain(service.transfer, allocation_id, payload)
    request.state.audit_target_id = row.resourceId
    return ResourcesResponse(message="Resource transferred", data=row)


@router.post("/allocations/{allocation_id}/reallocate", status_code=201,
             response_model=ResourcesResponse[AllocationRecord])
@coordinate_auth
def reallocate_resource(request: Request, actor: Actor, allocation_id: UUID, payload: AllocationIssue):
    service = _service(request, actor, "allocation", "reallocate")
    _assignee_target(request, actor, payload)
    row = _domain(service.reallocate, allocation_id, payload)
    request.state.audit_target_id = row.resourceId
    return ResourcesResponse(message="Resource reallocated", data=row)
