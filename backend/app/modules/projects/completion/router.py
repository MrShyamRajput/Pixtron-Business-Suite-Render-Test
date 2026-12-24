"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((15, ('POST', '/api/v1/projects/{id}/completion', 'projects.completion.create', 'id')),)
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
