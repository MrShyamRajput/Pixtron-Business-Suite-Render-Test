"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((20, ('GET', '/api/v1/planning/plans/{plan_id}/schedule', 'planning.schedule.read', 'plan_id')), (21, ('PUT', '/api/v1/planning/plans/{plan_id}/schedule', 'planning.schedule.upsert', 'plan_id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
