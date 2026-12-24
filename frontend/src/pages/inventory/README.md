# Inventory module handoff

This archive preserves the source paths expected by the frontend project. Copy `frontend/src/pages/inventory` and `frontend/src/components/EmptyBoxIllustration.tsx` into the matching paths in your React app.

## Screens

- `products/Products.tsx` — hardware and software catalog UI
- `stock-levels/StockLevels.tsx` — stock summary UI
- `warehouses/Warehouses.tsx` — warehouse and transfer UI
- `stock-movements/StockMovements.tsx` — current movement screen placeholder/duplicate stock-level UI
- `products/productsStore.ts` — product types and current local UI state helper

The module starts with empty product, warehouse, transfer, activity, and movement collections. Product/warehouse changes remain in page memory and are not connected to an API. `INVENTORY_MODULE.md` documents the recommended API surface, data rules, and backend acceptance scenarios.

## Runtime dependencies

The parent app must provide React 19 and `lucide-react`, and its Vite/Tailwind setup must support the existing utility classes. `EmptyBoxIllustration.tsx` is included because the inventory screens import it from the shared components folder.

## Backend integration

Replace the page-local product/warehouse state operations with API-backed queries and mutations. Keep stock-changing operations server-authoritative and use the API resource outline in `INVENTORY_MODULE.md`. Product lists currently do not persist across reloads.
