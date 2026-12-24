"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((34, ('POST', '/api/v1/inventory/stock-adjustments', 'inventory.stock_adjustments.create', None)),)
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
