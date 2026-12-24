"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((35, ('GET', '/api/v1/inventory/reservations', 'inventory.reservations.list', None)), (36, ('POST', '/api/v1/inventory/reservations', 'inventory.reservations.create', None)), (37, ('GET', '/api/v1/inventory/reservations/{id}', 'inventory.reservations.read', 'id')), (38, ('POST', '/api/v1/inventory/reservations/{id}/release', 'inventory.reservations.release', 'id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
