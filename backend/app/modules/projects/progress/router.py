"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((36, ('GET', '/api/v1/projects/{project_id}/progress', 'progress.read', 'project_id')), (37, ('POST', '/api/v1/projects/{project_id}/progress', 'progress.create', 'project_id')), (41, ('GET', '/api/v1/projects/{project_id}/timeline', 'progress.timeline.read', 'project_id')), (42, ('GET', '/api/v1/projects/{project_id}/progress-history', 'progress.history.list', 'project_id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
