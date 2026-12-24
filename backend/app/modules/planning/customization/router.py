"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((13, ('GET', '/api/v1/planning/plans/{plan_id}/customization', 'planning.customization.read', 'plan_id')), (14, ('PUT', '/api/v1/planning/plans/{plan_id}/customization', 'planning.customization.update', 'plan_id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
