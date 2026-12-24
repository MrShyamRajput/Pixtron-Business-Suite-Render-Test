"""Local-only FastAPI app using ephemeral in-memory Inventory test storage."""

from __future__ import annotations

import os
import sys
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

if os.getenv("PIXTRON_INVENTORY_DEV_MODE") != "1":
    raise RuntimeError(
        "This smoke app is local-only. Set PIXTRON_INVENTORY_DEV_MODE=1 to run it."
    )

# The host Settings package is a sibling of `CRM modules` in this repository.
CRM_ROOT = Path(__file__).resolve().parents[2]
if str(CRM_ROOT) not in sys.path:
    sys.path.insert(0, str(CRM_ROOT))
DEV_SUPPORT = Path(__file__).resolve().parent / "dev_support"
if str(DEV_SUPPORT) not in sys.path:
    sys.path.insert(0, str(DEV_SUPPORT))

from settings.audit import AuditService, InMemoryAuditSink  # noqa: E402
from settings.contracts import SettingsActor  # noqa: E402

try:  # Host layout: CRM modules/inventory
    from inventory.router import create_inventory_router  # type: ignore # noqa: E402
    from inventory.repository import InMemoryInventoryBackend  # type: ignore # noqa: E402
    from inventory.backend_routing import PrimaryWithMemoryFallback  # type: ignore # noqa: E402
    from inventory.service import InventoryService  # type: ignore # noqa: E402
except ModuleNotFoundError:  # Standalone workspace layout
    from .router import create_inventory_router  # noqa: E402
    from .repository import InMemoryInventoryBackend  # noqa: E402
    from .backend_routing import PrimaryWithMemoryFallback  # noqa: E402
    from .service import InventoryService  # noqa: E402


class LocalAllowPolicy:
    """Permissive policy for route smoke checks only; never use in production."""

    async def authorize(
        self,
        actor: SettingsActor,
        operation: str,
        *,
        tenant_id: str,
        resource_id: str | None = None,
    ) -> bool:
        return actor.tenant_id == tenant_id


def _local_actor(request) -> SettingsActor:
    # A fixed identity is intentionally limited to this local smoke app.
    return SettingsActor(subject_id="local-dev-user", tenant_id="local-dev-tenant")


memory_backend = InMemoryInventoryBackend()
backend = PrimaryWithMemoryFallback(
    primary=None,
    memory=memory_backend,
    fallback_reads=True,
    fallback_writes=True,
)
service = InventoryService(
    backend=backend,
    policy=LocalAllowPolicy(),
    audit=AuditService(InMemoryAuditSink()),
)

app = FastAPI(
    title="Pixtron CRM — M05 Inventory (local route smoke app)",
    version="0.1.0",
    description=(
        "Local in-memory API test host only. Data is lost when the process stops. "
        "Stock quantities are calculated from this process's movement ledger."
    ),
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(
    create_inventory_router(service, actor_provider=_local_actor)
)


@app.get("/", tags=["Health"])
async def health() -> dict[str, str]:
    return {"status": "ok", "mode": "local-in-memory-test-only"}
