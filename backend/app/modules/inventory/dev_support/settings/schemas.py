from collections.abc import Mapping


def contains_client_tenant_id(value):
    if isinstance(value, Mapping):
        return any(key == "tenant_id" or contains_client_tenant_id(item) for key, item in value.items())
    if isinstance(value, (list, tuple)):
        return any(contains_client_tenant_id(item) for item in value)
    return False
