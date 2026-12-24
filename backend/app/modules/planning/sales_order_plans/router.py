"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((7, ('GET', '/api/v1/planning/sales-orders/{sales_order_id}/plans', 'planning.sales_order_plans.list', 'sales_order_id')),)
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
