# Inventory backend handover

## Scope and layout

This is a copy of the existing `inventory` backend. The source was not edited. Business-area folders contain their route and implementation entry points. The root `router.py` registers them through `create_inventory_router`. Shared module implementations remain in the root. See `README.md` for module-specific examples and configuration.

## Business workflow

Maintain catalogs and warehouses, post stock movements, reserve or transfer stock, and review balances and history.

## Dependencies and integration

Purchase, Sales, Logistics, Manufacturing and Storage Facility exchange owner references and stock operations where adapters are configured.

The host supplies the existing shared runtime and repository adapters. Local development data is process-local. This copy does not include other business modules. Check the original README and integration interfaces for host configuration. Shared runtime behavior was not independently assessed in this handover.

## Endpoints

The table is generated from the registered FastAPI route descriptions. An asterisk marks a required parameter. Refer to the route schemas and README for operation-specific body validation. The content type column lists accepted request media types where declared.

| Method | Path | Parameters | Request content types |
|---|---|---|---|
| GET | `/api/v1/inventory/hardware-products` | search, q, item_type, category, version, status, product_family, sort_by, sortBy, sort_order, sortDirection, page, page_size, pageSize | — |
| POST | `/api/v1/inventory/hardware-products` | — | — |
| POST | `/api/v1/inventory/hardware-products/bulk-delete` | — | — |
| DELETE | `/api/v1/inventory/hardware-products/{id}` | — | — |
| GET | `/api/v1/inventory/hardware-products/{id}` | — | — |
| PATCH | `/api/v1/inventory/hardware-products/{id}` | — | — |
| PATCH | `/api/v1/inventory/hardware-products/{id}/minimum-stock` | — | — |
| GET | `/api/v1/inventory/hardware-products/{id}/related-records` | — | — |
| PATCH | `/api/v1/inventory/hardware-products/{id}/status` | — | — |
| GET | `/api/v1/inventory/hardware-products/{id}/stock` | — | — |
| GET | `/api/v1/inventory/reservations` | — | — |
| POST | `/api/v1/inventory/reservations` | — | — |
| GET | `/api/v1/inventory/reservations/{id}` | — | — |
| POST | `/api/v1/inventory/reservations/{id}/release` | — | — |
| GET | `/api/v1/inventory/software-products` | search, q, item_type, category, version, status, product_family, sort_by, sortBy, sort_order, sortDirection, page, page_size, pageSize | — |
| POST | `/api/v1/inventory/software-products` | — | — |
| POST | `/api/v1/inventory/software-products/bulk-delete` | — | — |
| DELETE | `/api/v1/inventory/software-products/{id}` | — | — |
| GET | `/api/v1/inventory/software-products/{id}` | — | — |
| PATCH | `/api/v1/inventory/software-products/{id}` | — | — |
| GET | `/api/v1/inventory/software-products/{id}/related-records` | — | — |
| POST | `/api/v1/inventory/software-products/{id}/related-records` | — | — |
| PATCH | `/api/v1/inventory/software-products/{id}/status` | — | — |
| POST | `/api/v1/inventory/stock-adjustments` | — | — |
| GET | `/api/v1/inventory/summary` | — | — |
| GET | `/api/v1/inventory/transfers` | search, status, warehouse_id, source_warehouse_id, destination_warehouse_id, sort_by, sortBy, sort_order, sortDirection, page, page_size, pageSize | — |
| POST | `/api/v1/inventory/transfers` | — | — |
| GET | `/api/v1/inventory/transfers/{id}` | — | — |
| POST | `/api/v1/inventory/transfers/{id}/cancel` | — | — |
| POST | `/api/v1/inventory/transfers/{id}/receive` | — | — |
| GET | `/api/v1/inventory/warehouses` | search, q, warehouse_type, type, location, status, sort_by, sortBy, sort_order, sortDirection, page, page_size, pageSize | — |
| POST | `/api/v1/inventory/warehouses` | — | — |
| POST | `/api/v1/inventory/warehouses/bulk-delete` | — | — |
| DELETE | `/api/v1/inventory/warehouses/{id}` | — | — |
| GET | `/api/v1/inventory/warehouses/{id}` | — | — |
| PATCH | `/api/v1/inventory/warehouses/{id}` | — | — |
| PATCH | `/api/v1/inventory/warehouses/{id}/status` | — | — |
| GET | `/api/v1/products` | search, q, item_type, category, version, status, product_family, sort_by, sortBy, sort_order, sortDirection, page, page_size, pageSize | — |
| POST | `/api/v1/products` | — | — |
| GET | `/api/v1/products/categories` | — | — |
| DELETE | `/api/v1/products/{id}` | — | — |
| GET | `/api/v1/products/{id}` | — | — |
| PATCH | `/api/v1/products/{id}` | — | — |
| GET | `/api/v1/products/{id}/history` | — | — |
| PATCH | `/api/v1/products/{id}/status` | — | — |
| GET | `/api/v1/stock-levels` | search, q, category, warehouse_id, stock_status, sort_by, sortBy, sort_order, sortDirection, page, page_size, pageSize | — |
| GET | `/api/v1/stock-levels/availability` | — | — |
| GET | `/api/v1/stock-levels/low-stock` | search, q, category, warehouse_id, stock_status, sort_by, sortBy, sort_order, sortDirection, page, page_size, pageSize | — |
| GET | `/api/v1/stock-levels/products/{product_id}` | — | — |
| GET | `/api/v1/stock-levels/summary` | warehouse_id | — |
| GET | `/api/v1/stock-levels/warehouses/{warehouse_id}` | — | — |
| PATCH | `/api/v1/stock-levels/{id}/threshold` | — | — |
| GET | `/api/v1/stock-movements` | search, q, source_type, source_module, related_module, movement_type, direction, warehouse_id, document_number, remark, movement_id, part_number, from_date, to_date, sort_by, sortBy, sort_order, sortDirection, page, page_size, pageSize | — |
| POST | `/api/v1/stock-movements` | — | — |
| POST | `/api/v1/stock-movements/adjustment` | — | — |
| POST | `/api/v1/stock-movements/returns` | — | — |
| POST | `/api/v1/stock-movements/stock-in` | — | — |
| POST | `/api/v1/stock-movements/stock-out` | — | — |
| GET | `/api/v1/stock-movements/summary` | — | — |
| POST | `/api/v1/stock-movements/transfer` | — | — |
| GET | `/api/v1/stock-movements/{id}` | — | — |
| POST | `/api/v1/stock-movements/{id}/cancel` | — | — |
| GET | `/api/v1/stock-movements/{id}/history` | — | — |
| GET | `/api/v1/warehouses` | search, q, warehouse_type, type, location, status, sort_by, sortBy, sort_order, sortDirection, page, page_size, pageSize | — |
| POST | `/api/v1/warehouses` | — | — |
| POST | `/api/v1/warehouses/bulk-delete` | — | — |
| DELETE | `/api/v1/warehouses/{id}` | — | — |
| GET | `/api/v1/warehouses/{id}` | — | — |
| PATCH | `/api/v1/warehouses/{id}` | — | — |
| GET | `/api/v1/warehouses/{id}/activity` | — | — |
| PATCH | `/api/v1/warehouses/{id}/status` | — | — |
| GET | `/api/v1/warehouses/{id}/stock` | — | — |

## Errors and examples

Business errors can include 404 for missing records, 409 for workflow conflicts, 422 for invalid input and 503 for unavailable dependencies. Exact responses depend on the operation. See `README.md` and the source tests for concrete request and response examples. Route descriptions alone do not capture every service validation rule.

## Tests

From a host with the shared packages installed and the copied folder's parent on the Python import path, install `{name}/requirements.txt`, then run `python -m pytest {name}/tests -q`. Local tests may require the development settings described in `README.md`. Tests were not executed during packaging.

- `tests/integration/test_inventory_router_registration.py`
- `tests/test_backend_routing.py`
- `tests/test_inventory_contract.py`
- `tests/test_inventory_domain.py`
- `tests/test_inventory_memory_backend.py`
- `tests/test_inventory_ui_contract.py`
- `tests/unit/test_inventory_layout.py`

## Standalone limitations

Shared runtime dependencies and real owner-module adapters must be supplied separately. No database, environment files, generated collections, frontend files or other module code were copied. Review the module README for the specific integration boundaries.
