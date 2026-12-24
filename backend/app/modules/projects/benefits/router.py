"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((43, ('GET', '/api/v1/projects/{project_id}/benefits', 'projects.benefits.list', 'project_id')), (44, ('POST', '/api/v1/projects/{project_id}/benefits', 'projects.benefits.create', 'project_id')), (45, ('GET', '/api/v1/projects/{project_id}/benefits/{benefit_id}', 'projects.benefits.read', 'project_id')), (46, ('PATCH', '/api/v1/projects/{project_id}/benefits/{benefit_id}', 'projects.benefits.update', 'project_id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
