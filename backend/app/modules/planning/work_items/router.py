"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((22, ('GET', '/api/v1/planning/plans/{plan_id}/work-items', 'planning.work_items.list', 'plan_id')), (23, ('POST', '/api/v1/planning/plans/{plan_id}/work-items', 'planning.work_items.create', 'plan_id')), (24, ('GET', '/api/v1/planning/work-items/{work_item_id}', 'planning.work_items.read', 'work_item_id')), (25, ('PATCH', '/api/v1/planning/work-items/{work_item_id}', 'planning.work_items.update', 'work_item_id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
