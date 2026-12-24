"""Existing route declarations for this business area."""
ROUTE_ENTRIES = ((1, ('GET', '/api/v1/projects/reports/department-wise', 'projects.department_report.read', None)),)
ROUTES = tuple(row for _, row in ROUTE_ENTRIES)
