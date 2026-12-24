"""Verify the existing business router registers with FastAPI."""
from fastapi import FastAPI
from inventory.router import create_inventory_router


def test_router_registration():
    app = FastAPI()
    app.include_router(create_inventory_router(object(), actor_provider=lambda request: None))
    paths = app.openapi()["paths"]
    assert paths
    assert all(path.startswith("/api/v1/") for path in paths)
