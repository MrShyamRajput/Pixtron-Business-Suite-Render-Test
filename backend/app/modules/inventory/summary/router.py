"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((0, ('GET', '/api/v1/inventory/summary', 'inventory.summary.read', None)),)
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
