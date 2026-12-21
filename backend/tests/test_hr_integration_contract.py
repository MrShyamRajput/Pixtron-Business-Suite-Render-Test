import re

from test_hr_api import API, hr_company
from test_tenants import platform


def test_integrated_hr_operations_require_authentication_and_deferred_routes_absent(hr_company):
    client, _, _, _, _ = hr_company
    schema = client.get("/openapi.json").json()
    families = ("/attendance", "/leaves", "/holiday-calendar", "/payroll")
    operations = [(method, path) for path, methods in schema["paths"].items()
                  if path.startswith(tuple(API + family for family in families))
                  for method in methods if method in {"get", "post", "put", "patch", "delete"}]
    assert len(operations) == 34
    for method, path in operations:
        path = re.sub(r"\{[^}]+\}", "00000000-0000-0000-0000-000000000000", path)
        assert client.request(method.upper(), path, json={} if method != "get" else None).status_code == 401
    assert not any("/devices" in path or "/payments" in path or "/payment-status" in path
                   or "/history" in path for _, path in operations)
