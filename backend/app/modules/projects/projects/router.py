"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((0, ('GET', '/api/v1/projects', 'projects.list', None)), (2, ('POST', '/api/v1/projects', 'projects.create', None)), (3, ('GET', '/api/v1/projects/{id}', 'projects.read', 'id')), (4, ('PATCH', '/api/v1/projects/{id}', 'projects.update', 'id')), (5, ('DELETE', '/api/v1/projects/{id}', 'projects.archive', 'id')), (10, ('POST', '/api/v1/projects/{id}/close', 'projects.close', 'id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
