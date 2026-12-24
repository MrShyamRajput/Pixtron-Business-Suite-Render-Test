from app.modules.auth.enums import UserRole
from app.modules.settings.models import DataScope

from .router import ROUTES


def permission_key(operation: str) -> tuple[str, str]:
    """Return the static Inventory feature/action pair for a route operation."""
    parts = operation.split(".")
    if len(parts) < 3 or parts[0] != "inventory":
        raise ValueError("Unknown Inventory operation")
    return ".".join(parts[1:-1]), parts[-1]


INVENTORY_ACTIONS = frozenset(permission_key(row[2]) for row in ROUTES)

# Ordinary-role grants are intentionally not seeded. Company Admin is the
# protected tenant administrator and receives Company scope for all operations.
INVENTORY_DEFAULTS = {
    UserRole.COMPANY_ADMIN: {key: DataScope.COMPANY for key in INVENTORY_ACTIONS},
}
