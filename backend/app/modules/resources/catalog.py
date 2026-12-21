from app.modules.auth.enums import UserRole
from app.modules.settings.models import DataScope


RESOURCE_ACTIONS = {
    ("inventory", "list"),
    ("inventory", "read"),
    ("inventory", "create"),
    ("inventory", "update"),
    ("inventory", "archive"),
    ("availability", "read"),
    ("availability", "history"),
    ("availability", "change"),
    ("allocation", "issue"),
    ("allocation", "list"),
    ("allocation", "read"),
    ("allocation", "history"),
    ("allocation", "return"),
    ("allocation", "transfer"),
    ("allocation", "reallocate"),
}

RESOURCE_DEFAULTS = {
    UserRole.COMPANY_ADMIN: {key: DataScope.COMPANY for key in RESOURCE_ACTIONS},
    UserRole.HR: {
        ("inventory", "list"): DataScope.COMPANY,
        ("inventory", "read"): DataScope.COMPANY,
        ("availability", "read"): DataScope.COMPANY,
        ("availability", "history"): DataScope.COMPANY,
        ("allocation", "list"): DataScope.COMPANY,
        ("allocation", "read"): DataScope.COMPANY,
        ("allocation", "history"): DataScope.COMPANY,
    },
}
