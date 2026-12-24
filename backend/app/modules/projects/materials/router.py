"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((11, ('GET', '/api/v1/projects/{id}/materials', 'projects.materials.list', 'id')), (12, ('POST', '/api/v1/projects/{id}/materials', 'projects.materials.create', 'id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
