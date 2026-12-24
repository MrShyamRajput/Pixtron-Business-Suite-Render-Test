"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((6, ('PATCH', '/api/v1/projects/{id}/status', 'projects.status.update', 'id')),)
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
