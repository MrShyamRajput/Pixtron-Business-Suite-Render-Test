"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((3, ('GET', '/api/v1/planning/plans/{plan_id}/documents', 'planning.documents.list', 'plan_id')), (4, ('POST', '/api/v1/planning/plans/{plan_id}/documents', 'planning.documents.create', 'plan_id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
