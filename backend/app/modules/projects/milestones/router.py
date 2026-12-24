"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((38, ('GET', '/api/v1/projects/{project_id}/milestones', 'milestones.list', 'project_id')), (39, ('POST', '/api/v1/projects/{project_id}/milestones', 'milestones.create', 'project_id')), (40, ('PATCH', '/api/v1/milestones/{id}', 'milestones.update', 'id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
