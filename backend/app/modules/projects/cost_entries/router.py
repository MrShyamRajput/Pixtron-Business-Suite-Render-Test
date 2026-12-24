"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((13, ('GET', '/api/v1/projects/{id}/cost-entries', 'projects.cost_entries.list', 'id')), (14, ('POST', '/api/v1/projects/{id}/cost-entries', 'projects.cost_entries.create', 'id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
