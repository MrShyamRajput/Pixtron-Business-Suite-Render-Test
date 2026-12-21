# Inventory Module — Backend API and Data Requirements

**Frontend location:** Frontend/src/pages/inventory/

This document describes the Inventory UI and the backend behavior needed to replace its current demo/browser state. It is intended as an implementation handoff for the backend developer. The UI contains Hardware Products, Software Products, Stock Levels, Warehouses, and Stock Movements. Hardware stock is shared by product, warehouse, transfer, stock level, and movement features. Software products are catalog items and do not participate in physical stock.

## 1. Current implementation and API boundary

- Hardware and software product arrays are held in React state and persisted in browser localStorage (pixtron_inventory_hardware_products, pixtron_inventory_software_products).
- Warehouses, transfers, warehouse movements, and warehouse activity are held in page-local state and initialized with sample records. They do not persist across reloads.
- Stock movement samples used by the Stock Levels page are static and are not generated from real product changes.
- The frontend uses display names for some relations (warehouse, project, contact, created-by). Backend storage should use stable IDs and return display labels as joined/expanded values.
- The current UI has no API client contract, authentication rules, tenant scoping, concurrency handling, or server pagination. Define those consistently with the rest of the application.

The backend should become the source of truth. Mutations that alter stock must be atomic and create immutable movement/audit records. Do not accept client-supplied previousStock, updatedStock, availableStock, or status as authoritative; calculate these on the server.

## 2. Shared domain model and rules

### 2.1 Product families

**Hardware product** fields represented in the UI:

- Identity/catalog: id, productName (required), partNumber, sku, category, productType (currently fixed to Good), unit, optional imageUrl, description, url.
- Commercial: currency (INR, USD, EUR), cost, price (required, non-negative), taxRate (options 0, 5, 12, 18, 28), contact.
- Lifecycle/audit: status (Active/Inactive), createdBy, dateCreated.
- Inventory configuration: minimumStock, reservedStock, per-warehouse physical quantities, purchase/sales history, and project usage.

Hardware category options: Printers, Print Heads, Cameras, Sensors, Spare Parts, Consumables, Accessories, Electrical Components, Other. Unit options: Piece, Box, Set, Meter, Litre, Kilogram, Pack, Other.

**Software product** fields represented in the UI:

- Identity/catalog: id, softwareName (Inspectra, Rapid, Codex, Opus, Panorama, Primus, Other), productCode, category, version, edition, optional imageUrl, description, url.
- Commercial: currency (INR, USD, EUR), cost, price (required, non-negative), contact.
- Lifecycle/audit: status (Active/Inactive), createdBy, dateCreated.
- Related data: related sales history and related projects (project, licenseCount, status).

Software categories shown: Dot Print Inspection, OCR/OCV Inspection, Code Reading and Verification, Geometry Inspection, Colour Inspection, 360° Inspection, Custom Inspection Software, Other. Editions shown: Standard, Professional, Enterprise, OEM. Software must not receive warehouse quantities or stock movement records.

### 2.2 Inventory quantities

Recommended per-product/per-warehouse balance fields:

- physicalQuantity: on-hand units at that warehouse.
- reservedQuantity: allocated/held units (reservation ownership should be represented by reservation/project/order records, not only a global number).
- availableQuantity = max(0, physicalQuantity - reservedQuantity).
- Product total physical stock is the sum of warehouse physical quantities. Product total reserved stock should be the sum of reservations. Product total available stock is the sum of warehouse available quantities.

The existing shared store helper sums warehouseStock.quantity for available stock without subtracting reserved stock, whereas Stock Levels row calculations subtract reserved stock and clamp at zero. Threshold comparisons also differ (less-than-or-equal minimum in the product helper, strict less-than in stock-level rows). Establish one backend rule and have all screens consume its computed fields. Confirm whether minimum stock is a product-wide threshold or a warehouse-specific threshold; current data stores one product-level minimum.

Intended stock status in the stock tables: Out of Stock when available quantity is zero or less; Low Stock when positive available quantity is below minimum; otherwise In Stock. The Products detail helper currently uses physical total and an inclusive threshold. The alerts copy says below minimum or zero. Align these behaviors in implementation.

### 2.3 Validation, authorization, and audit

- Reject negative quantities, price, cost, minimum stock, and adjustment actual count; reject zero/negative transfer quantity.
- Require active warehouse and a valid hardware product for stock operations. Do not allow source and destination to be the same.
- Prevent overselling/transferring/reserving beyond available quantity. Recheck under transaction/locking to avoid concurrent overdraw.
- Warehouse deletion/deactivation is blocked while it has physical stock or an open transfer (Pending, In Transit, or Partially Received). UI bulk delete skips blocked records and reports how many were retained.
- Record actor, timestamps, reason/notes, references, and before/after balances for every stock-changing action. Product/warehouse deletion should preserve history, preferably by soft deletion/archive when referenced.

## 3. Product Catalog screens

### 3.1 Hardware and Software list

Products has tabs for Hardware Products and Software Products.

List behaviors:
- Search hardware by product name, SKU, or part number; search software by software name or product code.
- Filter hardware by category/status; software by category/version/status. Clear filters and refresh/reset controls are available.
- Sort by name, price, cost, or date created; choose visible columns; list pagination sizes 5/10/25/50.
- Select rows and bulk delete. Each row supports details, edit, and activate/deactivate actions.
- Details show product metadata, price/cost, status, and for hardware warehouse stock and project material usage; software details show version/edition, URL, and related projects.

Create/update fields:
- Hardware create requires product name and price; accepts part number, SKU, category, currency, unit, cost, tax rate, contact, URL, status, and description. Type is fixed to Good. Cost and price cannot be negative. Save and Continue creates the record and keeps a cleared create form open.
- Software create requires software name and price; accepts product code, category, version, edition, currency, cost, contact, status, URL, and description. Save and Continue has the same repeated-create behavior.
- Editing updates catalog attributes and status. Backend should not allow edits to overwrite stock balances, reservation values, movement history, or server audit fields as part of a catalog patch.
- New hardware currently gets default minimum stock 10, reserved stock 0, and zero stock rows for the two sample warehouses. This is demo behavior; API should create a product with zero balances or use an explicit opening-stock operation. New software related-sales/projects begin empty.

### 3.2 Product details/history

Hardware details display available stock and stock status, warehouse-wise quantities, and project usage rows with required, reserved, and consumed quantities. Software details show related project license counts. Purchase/sales and project-related fields exist in the type model but are mostly sample/placeholder data. If other modules own purchases, sales, projects, or reservations, expose linked read-only summaries rather than duplicating those records in Inventory.

## 4. Stock Levels screen

### 4.1 Overview and alerts

KPI cards show Total Products, In Stock, Low Stock, and Out of Stock for hardware. Define whether counts use all products or active products; the screen currently does not consistently exclude inactive products. Low-stock/replenishment alerts list products whose available balance is below minimum or zero and open product stock details.

### 4.2 Table and controls

Search by product name, part number, SKU. Filter by category, warehouse, and stock status. Sort by product name, available stock, or last updated; choose columns; refresh/reset; list/kanban views; pagination. Columns: product name, part number, SKU, category, warehouse, available stock, reserved stock, minimum stock, stock status, last updated.

Warehouse filtering shows a selected warehouse balance; All shows total balances. The minimum-stock cell opens an edit modal. Stock details show total physical, reserved, available, minimum threshold, warehouse-wise balances, and movement history.

### 4.3 Minimum threshold update

The modal accepts a non-negative minimum stock value and saves it to the hardware product. This changes alert/status calculations only; it must not create a physical stock movement. Return recalculated status/summary after update.

## 5. Warehouses screen

### 5.1 Warehouse data and list

Warehouse fields: id, name (required), code (required; read-only during edit), type, status, address (required), country, state, city, pinCode, contactPerson, contactNumber, email, description, dateCreated.

Type options: Main Warehouse, Branch Warehouse, Service Storage, Spare Parts Warehouse, Other. Status: Active/Inactive.

The list searches name/code, filters by type, city/location, and status, sorts by name or creation date, supports column selection, list/kanban views, pagination, row details/edit/status toggle, and bulk delete. Columns include name/code/type/location/contact, product count, total quantity, status, and created date. KPI cards show total warehouses, active warehouses, total stock items, and pending transfers. Total Stock Items currently counts hardware products with positive total stock, not distinct warehouse/product balances; confirm intended meaning.

Create/update validates required name/code/address. Code is read-only on edit. New warehouse should start with no stock; status defaults Active. Return aggregates or provide an endpoint to fetch them.

### 5.2 Warehouse details

Tabs: Overview, Products & Stock, Stock Movements, Transfers, Activity History. Overview shows metadata and aggregate quantities. Products & Stock lists products having a balance row for this warehouse, with physical/available/reserved/minimum fields. Other tabs list the warehouse movements, transfers where it is source or destination, and activity events (created, activated/deactivated, transfers, adjustments, edits as appropriate).

### 5.3 Activate/deactivate and delete

Active warehouses appear as choices for transfer and adjustment. Deactivation is refused if physical stock is greater than zero or an open transfer involves the warehouse. Bulk deletion applies the same rule per selected warehouse and reports blocked items. Enforce checks on the server because UI checks can be stale.

### 5.4 Stock transfer

The form accepts source warehouse, destination warehouse, hardware product, transfer date, transfer quantity, and optional notes. It displays source on-hand quantity. Active warehouses and hardware products populate selectors. Submit creates a transfer number/reference and status; current UI immediately subtracts quantity from source, creates an In Transit transfer with one line and receivedQty zero, records a source Warehouse Transfer Out movement, then reports dispatched.

Transfer model should support header and one-or-more lines even though UI currently submits one product. Header fields: transfer ID/number, source/destination IDs, transfer date, status, notes, created/updated actor/time. Lines: product ID, requested quantity, received quantity. Status values declared in UI: Draft, Pending, In Transit, Partially Received, Completed, Cancelled. Current flow only creates In Transit; details expose transfer lists, implying receiving/completion workflow will be needed. Define dispatch/receive/cancel transitions and balance timing with backend developer. Recommended: dispatch atomically moves quantity out of source into an in-transit balance; receipt moves received units into destination, allows partial receipt, and preserves variance; cancellation reverses only quantities not yet received. Transfer between warehouses must not count as company-wide stock increase/decrease, but should create linked out/in movement events.

The UI currently has no receiving action. Treat it as an API/workflow requirement to support the statuses and destination history, and coordinate intended UI change with frontend owner.

### 5.5 Stock adjustment from Warehouses

Form accepts active warehouse, hardware product, actual physical quantity, and required reason. It displays current system quantity and auto-calculated difference (actual minus system). Submit replaces that warehouse/product balance with actual count (creating a balance row if absent), then records a Stock Adjustment movement with absolute difference and before/after counts. The modal accepts zero. Store signed delta separately or derive it from before/after; retain reason, actor, and timestamp. Adjustment changes physical stock and should be transactional with the movement record.

## 6. Stock Movements screen and audit events

The movement list is intended to provide a searchable/auditable ledger, with summary cards for Total Movements, Stock In, Stock Out, Transfers. Search by movement ID, product, SKU, part number. Filter by direction, movement type, warehouse, related module. Sort by date, movement ID, quantity; choose columns and paginate. Columns include movement ID, date, product, SKU/part number, movement type, warehouse, signed quantity, previous stock, updated stock, reference, and created by. Selecting a row opens a detail page with Movement Information, Product & Stock Impact, and Movement Timeline.

Movement type values used across code/sample data include Goods Received, Stock Reserved, Stock Released, Stock Dispatched, Stock Returned, Warehouse Transfer / Transfer In / Transfer Out, Project Issue, Sales Dispatch, Customer Return, and Stock Adjustment. Normalize types and direction in the API; transfers should be linked movement pairs. Each event should include movement ID, timestamp/date, product ID, warehouse ID, event type, signed quantity, previous/updated physical balance, related module/reference ID and reference number, remarks/reason, actor ID, and optional transfer/reservation/order/project relation. Persist events as append-only audit rows. Summary totals and movement details should be server-derived.

The Stock Movements file currently exports a component named StockLevels, duplicates Stock Levels UI, and does not implement the movement list or its record-adjustment action described by the surrounding inventory design. Warehouse detail and stock-level detail have sample movement histories. Backend endpoints should still support a canonical ledger; frontend work is needed to wire the dedicated screen to it.

## 7. Suggested API surface

Names are suggestions; align routes and response conventions with the project backend.

| Resource | Suggested operations | Purpose |
|---|---|---|
| Hardware products | GET/POST /inventory/hardware-products, GET/PATCH/DELETE /inventory/hardware-products/{id}, bulk delete/status action | Search/filter/page catalog and maintain hardware metadata |
| Software products | GET/POST /inventory/software-products, GET/PATCH/DELETE /inventory/software-products/{id}, bulk delete/status action | Catalog software and linked sales/project summaries |
| Stock summary | GET /inventory/stock-levels with search/category/warehouse/status/sort/page; GET /inventory/stock-levels/summary; PATCH /inventory/hardware-products/{id}/minimum-stock | Table, KPI counts, alerts, threshold update |
| Warehouse balances | GET /inventory/warehouses/{id}/stock, GET /inventory/hardware-products/{id}/stock | Product and warehouse details with physical/reserved/available balances |
| Warehouses | GET/POST /inventory/warehouses, GET/PATCH/DELETE /inventory/warehouses/{id}, bulk delete/status action | Warehouse CRUD, aggregates and lifecycle actions |
| Transfers | GET/POST /inventory/transfers, GET /inventory/transfers/{id}, dispatch/receive/cancel actions | Transfer list/details, dispatch and partial/full receipt lifecycle |
| Adjustments | POST /inventory/stock-adjustments | Atomic count correction and ledger event |
| Movements | GET /inventory/stock-movements, GET /inventory/stock-movements/{id}, GET /inventory/stock-movements/summary | Filterable append-only ledger, details, KPI totals |
| Activity | GET /inventory/warehouses/{id}/activity | Warehouse activity timeline |

List endpoints should support consistent query parameters (q, filters, sortBy, sortDirection, page, pageSize) and return items, total, page, pageSize. Use IDs in write payloads, ISO-8601 timestamps, explicit numeric quantity units, field-level validation errors, and consistent not-found/conflict responses. Stock-changing endpoints should return updated balances plus created transfer/movement IDs.

## 8. Key acceptance scenarios for API design

1. Create/edit/archive hardware and software products with required-field and non-negative price/cost validation.
2. Query stock summary by all warehouses or one warehouse; reserved stock cannot make available stock negative.
3. Update minimum stock without changing quantity or adding a movement.
4. Create warehouse; include accurate aggregate counts and disallow deletion/deactivation while stock or open transfers exist.
5. Dispatch a transfer only if source has enough stock; make the operation concurrency-safe and auditable.
6. Receive all or part of an in-transit transfer; destination quantity and linked movements reflect actual receipt, and transfer status changes correctly.
7. Apply a physical count adjustment, including zero; persist signed delta, before/after balance, reason, actor, and event atomically.
8. Search/filter/paginate movement history and compute stock-in/out/transfer totals consistently.
9. Keep ledger and referenced records available when products or warehouses are archived/deleted.

## 9. Open decisions for backend/frontend alignment

- Is minimum stock global per product or configurable per warehouse?
- Does stock status use physical or available quantity, and does equality with minimum count as Low Stock?
- Should inactive products appear in stock KPIs and alerts?
- Should transfer dispatch immediately remove source stock, or reserve it until receipt? How is in-transit quantity reported?
- Which other modules create goods received, sales dispatch, customer return, project issue, reservation, purchase/sales history, and related-project records?
- Is quantity fractional for Meter/Litre/Kilogram units, or must all quantities be integers?
- Which auth/role permissions control catalog writes, adjustment, transfer dispatch/receipt, and deletion?

