"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((47, ('GET', '/api/v1/projects/{project_id}/benefits/{benefit_id}/measurements', 'projects.benefit_measurements.list', 'project_id')), (48, ('POST', '/api/v1/projects/{project_id}/benefits/{benefit_id}/measurements', 'projects.benefit_measurements.create', 'project_id')), (49, ('PATCH', '/api/v1/projects/{project_id}/benefits/{benefit_id}/measurements/{measurement_id}/verification', 'projects.benefit_measurements.verify', 'project_id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
