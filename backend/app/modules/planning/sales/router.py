"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((5, ('GET', '/api/v1/planning/sales-orders/{sales_order_id}/serial-items', 'planning.sales.serial_items.list', 'sales_order_id')), (6, ('GET', '/api/v1/planning/sales-orders/{sales_order_id}/items', 'planning.sales.order_items.list', 'sales_order_id')))
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
