# Pixtron M05 — Inventory

Backend-only FastAPI module for Products, Stock Levels, Warehouses, and Stock Movements. The canonical route/method set is in `router.py`; the local app runs the module against an ephemeral in-memory implementation so API workflows can be exercised before the PostgreSQL repository is connected.

## Local API test store

`InMemoryInventoryBackend` provides tenant-scoped hardware and software catalogs, product/warehouse CRUD and status, searchable/filterable/sortable/paginated views, stock summaries, warehouse aggregates, stock movement history, reservations, transfer dispatch/partial receipt/cancel, physical count adjustments, and minimum-stock rules. Software catalog records never enter physical stock. Data is held in the Uvicorn process and is discarded when it stops or reloads. Responses include `mode: in_memory_smoke` so local results are distinguishable from the production response contract.

### Product payload

Create requires `sku`, `category`, `unit`, `purchase_price`, `selling_price`, and `tax_rate`. Prices must be nonnegative; tax rate must be between 0 and 100. `status` may be `active` or `inactive` and defaults to `active`. SKU is unique per tenant.

For the canonical `/api/v1/products` API, `name` is optional for compatibility and defaults to the SKU. `item_type` is `product` or `service` and defaults to `product`; service items are listed and priced but do not receive stock balances or stock movements. The UI adapters `/api/v1/inventory/hardware-products` and `/api/v1/inventory/software-products` accept the UI camelCase fields (`productName`/`softwareName`, `price`, `cost`, `taxRate`, and related catalog metadata) and return both canonical fields and UI aliases. Hardware defaults to a minimum stock of 10 and zero reserved stock. Software has no warehouse stock or stock movement support. `image_reference` stores a central Documents/object-storage reference, not image bytes. Responses include tax-inclusive prices rounded to two decimal places.

```json
{
  "sku": "SKU-001",
  "name": "Industrial Sensor",
  "item_type": "product",
  "category": "Hardware",
  "unit": "each",
  "purchase_price": 10,
  "selling_price": 15,
  "tax_rate": 18,
  "image_reference": "documents/stock/SKU-001.png",
  "status": "active"
}
```

List APIs accept `search` or UI alias `q`, category/status/family filters, sorting (`sort_by` or `sortBy`, `sort_order` or `sortDirection`), and pagination (`page`, `page_size` or `pageSize`). `GET /api/v1/inventory/summary` preserves the original stock valuation summary. `GET /api/v1/stock-levels/summary` returns total/in-stock/low-stock/out-of-stock hardware counts using available quantity; low-stock includes zero availability or positive availability below the threshold.

### Warehouse payload

The UI warehouse route requires `name`, `code`, and `address`; code is unique within the tenant and immutable after creation. It accepts type, country/state/city/pin code, contact person/number, email, description, and status. List/detail responses include stock and pending-transfer aggregates. Deactivation/archive is blocked while physical stock or an open transfer exists; bulk-delete returns successful IDs and blocked reasons separately.

### Movement payloads

- Stock-in, stock-out, and returns: `product_id`, `warehouse_id`, positive `quantity`.
- Optional timeline metadata: `source_type` (for example `purchase`, `invoice`, or `opening_stock`), `document_number`, and `remark`. Opening stock is posted through the existing stock-in route with `source_type: "opening_stock"`.
- Transfer: `product_id`, `source_warehouse_id`, `destination_warehouse_id`, positive `quantity`.
- Adjustment: `product_id`, `warehouse_id`, nonzero signed `quantity_delta`.
- Multiple product lines may be sent in an `items` array with shared header fields such as `source_module`, `source_record_id`, and `idempotency_key`.
- Stock-out, transfers, negative adjustments, and cancellation cannot take on-hand below zero or below the reserved quantity.
- `idempotency_key` is optional in the local adapter: exact retries return the prior movement, while reusing a key for a different request returns 409. The canonical API contract still needs to approve the key's location and behavior.
- Returns are modeled locally as stock returned into a warehouse. Partial receipt/fulfillment totals remain owned by Purchase/Sales.

Stock-level rows expose physical/on-hand, reserved, available, minimum, category, warehouse, last-updated, and UI stock status fields. Availability accepts `product_id` and optional `warehouse_id`. The UI hardware minimum-stock route updates the product threshold without creating a stock movement; the legacy per-stock-level threshold route remains available. Reservation APIs provide tenant-scoped create/read/list/release behavior and update available stock. Related Sales/Projects modules can call `InventoryService.reserve_stock(...)` and `release_stock_reservation(...)`.

`GET /api/v1/stock-movements` accepts search, movement/direction/warehouse/source-module/reference filters, date filters, sorting, and pagination. The original movement-header `items` response is preserved; `timeline_items` adds product and warehouse names, movement/event type, signed quantity, before/after physical balance, reference, actor, and timestamp. `GET /api/v1/stock-movements/summary` provides server-derived movement counts.

The UI transfer API dispatches stock out of the source into an in-transit record, accepts partial or complete receipt into the destination, and cancellation returns only the still-outstanding quantity. The physical count API accepts `actual_quantity: 0`, requires a reason, computes the delta on the server, and writes the balance and movement record together in the local adapter. The PostgreSQL repository must implement these mutations transactionally.

Stock-changing movement, transfer creation, reservation, and physical count operations accept an optional `Idempotency-Key` header (or `idempotency_key` in the JSON body for local compatibility). They replay the original result for an identical key/payload and return 409 when a key is reused for a different operation or payload.

## Start local Uvicorn

From the CRM repository root in **Command Prompt**:

```cmd
set PIXTRON_INVENTORY_DEV_MODE=1
python -m uvicorn --app-dir "CRM modules" inventory.dev_app:app --host 127.0.0.1 --port 8766
```

Open `http://127.0.0.1:8766/docs`. The local app uses a fixed development identity and permissive test policy. Do not expose it beyond local testing.

Import `Inventory_M05.postman_collection.json` into Postman and run the full collection from its top level. It uses `http://127.0.0.1:8766`, captures created product/warehouse/movement/stock-level IDs, tests each response for HTTP 2xx, and runs cleanup last. Reimport the file after collection changes. Run sequentially so create requests set IDs before dependent requests.

## Storage and host integration

`PrimaryWithMemoryFallback` keeps the PostgreSQL adapter as primary when the host injects it. It falls back to memory for read availability failures; memory writes can be enabled explicitly for local testing. Production writes default to 503 during database outages because RAM writes are not durable and are not replayed when PostgreSQL recovers. The PostgreSQL adapter must translate connection failures to `InventoryDatabaseUnavailable`; validation and business-rule errors must not trigger fallback.

The Inventory PostgreSQL repository/schema is a later host integration. The router/service ports also accept host authentication, Dynamic RBAC, and shared audit adapters when the main application is assembled.

## Cross-module handoffs

- Purchase owns PO receiving. `InventoryService.receive_purchase_stock(...)` posts received lines as stock-in with Purchase source references; it does not implement the Purchase receive route.
- Sales owns fulfillment. `InventoryService.fulfill_sales_stock(...)` posts stock-out after Sales selects fulfillment lines. Reservation/release API routes and service handoffs now exist; Sales must call them using its order IDs and its own authorization rules.
- Projects owns `/api/v1/projects/{id}/materials`. `InventoryService.consume_project_materials(...)` records material issues as stock-out with project source references; it does not duplicate the Projects route.
- Logistics reads Inventory-owned transfers through `GET /api/v1/inventory/transfers/{id}`. Inventory creates the transfer and deducts source stock once; Logistics links a transport shipment to that transfer, then calls `/receive` with actual per-product quantities or `/cancel` to return still-outstanding quantity to the source warehouse. The transfer receive/cancel local APIs accept `idempotency_key` in the request body so Logistics can safely retry a handoff.
- Dashboard owns `/api/v1/dashboard/alerts`; it can consume Inventory low-stock results. No Dashboard route is added here.
- Finance owns accounting. No inventory valuation endpoint or costing method is defined, so valuation is not calculated here.

## Remaining host integration decisions

The local adapter is process-memory only. PostgreSQL persistence, production authorization/RBAC, cross-process atomic locking, shared audit sink integration, storage migrations, and host calls from Purchase/Sales/Projects remain integration work. Confirm idempotency header/body placement, return eligibility, cancellation rules when later movements exist, Finance valuation method/endpoint, and whether category/unit catalogs need separate APIs before production.

## Tests

From the CRM repository root:

```cmd
python -m pytest -c "CRM modules\inventory\pytest.ini" "CRM modules\inventory\tests" -q
```

Tests cover route/method parity, tenant derivation, local CRUD/history, stock calculations and movement rules, idempotency, host-service handoffs, and PostgreSQL-primary/memory-fallback selection.
