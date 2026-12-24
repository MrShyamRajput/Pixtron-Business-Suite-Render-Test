from app.modules.auth.enums import UserRole
from app.modules.settings.models import DataScope

from .routes import ROUTES


def permission_key(operation: str) -> tuple[str, str]:
    """Map a static Projects operation to its feature/action permission pair."""
    parts = operation.split(".")
    if len(parts) < 2:
        raise ValueError("Unknown Projects operation")
    return ".".join(parts[:-1]), parts[-1]


PROJECT_ACTIONS = frozenset(permission_key(operation) for _, _, operation, _ in ROUTES)

# Approved initial policy: Company Admin Company scope; no default grants for
# HR, Manager, or Employee. Additional grants remain governed by host DRBAC.
PROJECTS_DEFAULTS = {
    UserRole.COMPANY_ADMIN: {key: DataScope.COMPANY for key in PROJECT_ACTIONS},
}
