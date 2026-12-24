"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((8, ('GET', '/api/v1/projects/{id}/documents', 'projects.documents.list', 'id')), (9, ('POST', '/api/v1/projects/{id}/documents', 'projects.documents.create', 'id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
