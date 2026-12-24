"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((7, ('PATCH', '/api/v1/projects/{id}/manager', 'projects.manager.update', 'id')),)
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
