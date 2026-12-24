"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((50, ('GET', '/api/v1/projects/{project_id}/roi', 'projects.roi.read', 'project_id')),)
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
