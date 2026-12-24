"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((2, ('POST', '/api/v1/planning/opportunities/stage-events', 'planning.opportunities.stage_event', None)),)
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
