"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((29, ('GET', '/api/v1/inventory/transfers', 'inventory.transfers.list', None)), (30, ('POST', '/api/v1/inventory/transfers', 'inventory.transfers.create', None)), (31, ('GET', '/api/v1/inventory/transfers/{id}', 'inventory.transfers.read', 'id')), (32, ('POST', '/api/v1/inventory/transfers/{id}/receive', 'inventory.transfers.receive', 'id')), (33, ('POST', '/api/v1/inventory/transfers/{id}/cancel', 'inventory.transfers.cancel', 'id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
