from app.modules.auth.enums import UserRole
from app.modules.settings.models import DataScope


# Only Planning-owned operations are exposed by the host in this integration batch.
PLANNING_ACTIONS = frozenset({
    ("plans", "list"), ("plans", "read"), ("plans", "update"), ("plans", "complete"),
    ("customization", "read"), ("customization", "update"),
    ("requirements", "list"), ("requirements", "create"), ("requirements", "read"),
    ("requirements", "update"), ("requirements", "archive"),
    ("schedule", "read"), ("schedule", "upsert"),
    ("work_items", "list"), ("work_items", "create"), ("work_items", "read"),
    ("work_items", "update"),
    ("hardware_components", "list"), ("hardware_components", "create"),
})

PLANNING_DEFAULTS = {
    UserRole.COMPANY_ADMIN: {key: DataScope.COMPANY for key in PLANNING_ACTIONS}
}
