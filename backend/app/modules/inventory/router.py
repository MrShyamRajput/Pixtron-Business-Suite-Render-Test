"""Exact M05 routes; request/response shapes remain delegated to the contract owner."""

from __future__ import annotations

import inspect
from typing import Any, Callable

from fastapi import APIRouter, HTTPException, Query, Request

from .contracts import AuthenticationRequired, AuthorizationDenied, SettingsActor

from .service import InventoryService

ActorProvider = Callable[[Request], SettingsActor | None | Any]
OperationAuditor = Callable[[Request, str, str, int, str | None, Any], None]
ServiceProvider = Callable[[Request, SettingsActor], InventoryService]

# (method, path, operation key, resource path parameter)
from .summary.router import ROUTE_ENTRIES as _summary_entries
from .stock_levels.router import ROUTE_ENTRIES as _stock_levels_entries
from .stock_movements.router import ROUTE_ENTRIES as _stock_movements_entries
from .hardware_products.router import ROUTE_ENTRIES as _hardware_products_entries
from .software_products.router import ROUTE_ENTRIES as _software_products_entries
from .ui_warehouses.router import ROUTE_ENTRIES as _ui_warehouses_entries
from .transfers.router import ROUTE_ENTRIES as _transfers_entries
from .stock_adjustments.router import ROUTE_ENTRIES as _stock_adjustments_entries
from .reservations.router import ROUTE_ENTRIES as _reservations_entries
from .warehouses.router import ROUTE_ENTRIES as _warehouses_entries
from .products.router import ROUTE_ENTRIES as _products_entries

_RETAINED_ENTRIES = []
ROUTES = tuple(row for _, row in sorted((*_RETAINED_ENTRIES, *(entry for group in (_summary_entries, _stock_levels_entries, _stock_movements_entries, _hardware_products_entries, _software_products_entries, _ui_warehouses_entries, _transfers_entries, _stock_adjustments_entries, _reservations_entries, _warehouses_entries, _products_entries,) for entry in group))))


def create_inventory_router(
    service: InventoryService | None = None,
    *,
    actor_provider: ActorProvider,
    route_dependencies: list[Any] | None = None,
    operation_auditor: OperationAuditor | None = None,
    service_provider: ServiceProvider | None = None,
) -> APIRouter:
    router = APIRouter(tags=["Inventory"])

    def make_endpoint(operation: str, resource_param: str | None):
        async def dispatch(request: Request):
            actor = None
            resource_id = request.path_params.get(resource_param) if resource_param else None

            def record(outcome: str, status_code: int, result=None):
                if operation_auditor is not None:
                    operation_auditor(
                        request, operation, outcome, status_code, resource_id, result
                    )

            try:
                actor = actor_provider(request)
                if inspect.isawaitable(actor):
                    actor = await actor
                payload = None
                if request.method in {"POST", "PATCH", "PUT"}:
                    raw = await request.body()
                    if raw:
                        payload = await request.json()
                        if not isinstance(payload, dict):
                            raise HTTPException(422, "Request body must be a JSON object")
                idempotency_key = request.headers.get("Idempotency-Key")
                if idempotency_key:
                    payload = dict(payload or {})
                    payload.setdefault("idempotency_key", idempotency_key)
                selected_service = (
                    service_provider(request, actor)
                    if service_provider is not None and actor is not None
                    else service
                )
                if selected_service is None:
                    raise RuntimeError("Inventory service is not configured")
                result = await selected_service.execute(
                    operation,
                    actor=actor,
                    resource_id=request.path_params.get(resource_param) if resource_param else None,
                    payload=payload,
                    query=dict(request.query_params),
                )
                record("success", 201 if request.method == "POST" and operation in {
                    "inventory.hardware_products.create",
                    "inventory.software_products.create",
                    "inventory.software_products.related_records.create",
                    "inventory.ui_warehouses.create",
                    "inventory.transfers.create",
                    "inventory.stock_adjustments.create",
                    "inventory.reservations.create",
                } else 200, result)
                return result
            except AuthenticationRequired as exc:
                record("failure", 401)
                raise HTTPException(401, str(exc)) from exc
            except AuthorizationDenied as exc:
                record("failure", 403)
                raise HTTPException(403, str(exc)) from exc
            except HTTPException as exc:
                record("failure", exc.status_code)
                raise
            except ValueError as exc:
                record("failure", 422)
                raise HTTPException(422, str(exc)) from exc
            except Exception:
                record("failure", 500)
                raise

        endpoint_name = operation.replace(".", "_")
        if operation in {"inventory.products.list", "inventory.hardware_products.list", "inventory.software_products.list"}:
            async def endpoint(
                request: Request,
                search: str | None = Query(default=None, description="Search product/service name, SKU, and category"),
                q: str | None = Query(default=None, description="UI search alias"),
                item_type: str | None = Query(default=None, description="Filter by product or service"),
                category: str | None = Query(default=None),
                version: str | None = Query(default=None),
                status: str | None = Query(default=None),
                product_family: str | None = Query(default=None),
                sort_by: str | None = Query(default=None),
                sortBy: str | None = Query(default=None),
                sort_order: str = Query(default="asc"),
                sortDirection: str | None = Query(default=None),
                page: int = Query(default=1, ge=1),
                page_size: int | None = Query(default=None, ge=1, le=1000),
                pageSize: int | None = Query(default=None, ge=1, le=1000),
            ):
                return await dispatch(request)
        elif operation == "inventory.stock_levels.summary.read":
            async def endpoint(request: Request, warehouse_id: str | None = Query(default=None)):
                return await dispatch(request)
        elif operation == "inventory.stock_movements.summary.read":
            async def endpoint(request: Request):
                return await dispatch(request)
        elif operation == "inventory.transfers.list":
            async def endpoint(
                request: Request,
                search: str | None = Query(default=None),
                status: str | None = Query(default=None),
                warehouse_id: str | None = Query(default=None),
                source_warehouse_id: str | None = Query(default=None),
                destination_warehouse_id: str | None = Query(default=None),
                sort_by: str | None = Query(default=None),
                sortBy: str | None = Query(default=None),
                sort_order: str = Query(default="desc"),
                sortDirection: str | None = Query(default=None),
                page: int = Query(default=1, ge=1),
                page_size: int | None = Query(default=None, ge=1, le=1000),
                pageSize: int | None = Query(default=None, ge=1, le=1000),
            ):
                return await dispatch(request)
        elif operation == "inventory.stock_movements.list":
            async def endpoint(
                request: Request,
                search: str | None = Query(default=None, description="Search product, source, document number, or remark"),
                q: str | None = Query(default=None),
                source_type: str | None = Query(default=None),
                source_module: str | None = Query(default=None),
                related_module: str | None = Query(default=None),
                movement_type: str | None = Query(default=None),
                direction: str | None = Query(default=None),
                warehouse_id: str | None = Query(default=None),
                document_number: str | None = Query(default=None),
                remark: str | None = Query(default=None),
                movement_id: str | None = Query(default=None),
                part_number: str | None = Query(default=None),
                from_date: str | None = Query(default=None, description="Inclusive ISO 8601 date or datetime"),
                to_date: str | None = Query(default=None, description="Inclusive ISO 8601 date or datetime"),
                sort_by: str | None = Query(default=None),
                sortBy: str | None = Query(default=None),
                sort_order: str = Query(default="desc"),
                sortDirection: str | None = Query(default=None),
                page: int = Query(default=1, ge=1),
                page_size: int | None = Query(default=None, ge=1, le=1000),
                pageSize: int | None = Query(default=None, ge=1, le=1000),
            ):
                return await dispatch(request)
        elif operation in {"inventory.stock_levels.list", "inventory.stock_levels.low_stock.list"}:
            async def endpoint(
                request: Request,
                search: str | None = Query(default=None),
                q: str | None = Query(default=None),
                category: str | None = Query(default=None),
                warehouse_id: str | None = Query(default=None),
                stock_status: str | None = Query(default=None),
                sort_by: str | None = Query(default=None),
                sortBy: str | None = Query(default=None),
                sort_order: str = Query(default="asc"),
                sortDirection: str | None = Query(default=None),
                page: int = Query(default=1, ge=1),
                page_size: int | None = Query(default=None, ge=1, le=1000),
                pageSize: int | None = Query(default=None, ge=1, le=1000),
            ):
                return await dispatch(request)
        elif operation in {"inventory.warehouses.list", "inventory.ui_warehouses.list"}:
            async def endpoint(
                request: Request,
                search: str | None = Query(default=None),
                q: str | None = Query(default=None),
                warehouse_type: str | None = Query(default=None),
                type: str | None = Query(default=None),
                location: str | None = Query(default=None),
                status: str | None = Query(default=None),
                sort_by: str | None = Query(default=None),
                sortBy: str | None = Query(default=None),
                sort_order: str = Query(default="asc"),
                sortDirection: str | None = Query(default=None),
                page: int = Query(default=1, ge=1),
                page_size: int | None = Query(default=None, ge=1, le=1000),
                pageSize: int | None = Query(default=None, ge=1, le=1000),
            ):
                return await dispatch(request)
        else:
            async def endpoint(request: Request):
                return await dispatch(request)
        endpoint.__name__ = endpoint_name
        return endpoint

    for method, path, operation, resource_param in ROUTES:
        status_code = 201 if method == "POST" and operation in {
            "inventory.hardware_products.create",
            "inventory.software_products.create",
            "inventory.software_products.related_records.create",
            "inventory.ui_warehouses.create",
            "inventory.transfers.create",
            "inventory.stock_adjustments.create",
            "inventory.reservations.create",
        } else 200
        router.add_api_route(
            path,
            make_endpoint(operation, resource_param),
            methods=[method],
            name=operation,
            status_code=status_code,
            dependencies=route_dependencies or [],
        )

    return router
