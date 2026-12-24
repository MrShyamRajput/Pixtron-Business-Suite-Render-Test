"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((0, ('GET', '/api/v1/planning/hardware-components', 'planning.hardware_components.list', None)), (1, ('POST', '/api/v1/planning/hardware-components', 'planning.hardware_components.create', None)))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
