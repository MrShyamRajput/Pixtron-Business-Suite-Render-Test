from uuid import NAMESPACE_URL, uuid5

from app.modules.auth.enums import UserRole
from app.modules.hr.catalog import HR_SCOPES
from app.modules.resources.catalog import RESOURCE_ACTIONS
from app.modules.crm.catalog import CRM_ACTIONS
from app.modules.planning.catalog import PLANNING_ACTIONS
from app.modules.projects.catalog import PROJECT_ACTIONS
from app.modules.inventory.catalog import INVENTORY_ACTIONS
from app.modules.settings.models import DataScope, PermissionDefinition
from app.modules.settings.repositories import InMemoryPermissionRegistry


COMPANY_ACTIONS = {
    ("settings", "permission"): ("read",),
    ("settings", "role"): ("list", "read"),
    ("settings", "custom_role"): ("create", "rename", "delete"),
    ("company", "profile"): ("read", "update_contact"),
}
PLATFORM_ACTIONS = {
    ("company", "profile"): ("read", "update_contact", "update_identity"),
    ("company", "registration"): ("create",),
    ("company", "directory"): ("list",),
    ("company", "lifecycle"): ("activate", "deactivate", "delete"),
    ("company", "invitation"): ("resend",),
    ("company", "subscription"): ("assign",),
    ("subscription", "plan"): ("list", "create", "update"),
    ("subscription", "module_registry"): ("list", "create"),
}


def keys(actions):
    return frozenset((*prefix, action) for prefix, verbs in actions.items() for action in verbs)


DEFAULT_KEYS = {
    UserRole.COMPANY_ADMIN: keys(COMPANY_ACTIONS),
    UserRole.SUPER_ADMIN: keys(PLATFORM_ACTIONS),
}


def default_registry() -> InMemoryPermissionRegistry:
    registry = InMemoryPermissionRegistry()
    for key in sorted(DEFAULT_KEYS[UserRole.COMPANY_ADMIN] | DEFAULT_KEYS[UserRole.SUPER_ADMIN]):
        module, feature, action = key
        platform = key not in DEFAULT_KEYS[UserRole.COMPANY_ADMIN]
        registry.register(PermissionDefinition(
            id=uuid5(NAMESPACE_URL, "pixtron/permission/" + "/".join(key)),
            module=module, feature=feature, action=action, protected=True, platform=platform,
            requires_module=False,
            scopes=frozenset() if platform else frozenset({DataScope.COMPANY}),
        ))
    registry.register(PermissionDefinition(
        id=uuid5(NAMESPACE_URL, "pixtron/permission/audit/event/read"),
        module="audit", feature="event", action="read", scopes=frozenset(DataScope),
        requires_module=False,
    ))
    for (feature, action), scopes in HR_SCOPES.items():
        registry.register(PermissionDefinition(
            id=uuid5(NAMESPACE_URL, f"pixtron/permission/hr/{feature}/{action}"),
            module="hr", feature=feature, action=action, scopes=scopes,
        ))
    for feature, action in sorted(RESOURCE_ACTIONS):
        registry.register(PermissionDefinition(
            id=uuid5(NAMESPACE_URL, f"pixtron/permission/resources/{feature}/{action}"),
            module="resources", feature=feature, action=action,
            scopes=frozenset({DataScope.COMPANY}),
        ))
    for feature, action in sorted(CRM_ACTIONS):
        registry.register(PermissionDefinition(
            id=uuid5(NAMESPACE_URL, f"pixtron/permission/crm/{feature}/{action}"),
            module="crm", feature=feature, action=action,
            scopes=frozenset({DataScope.COMPANY}),
        ))
    for feature, action in sorted(PLANNING_ACTIONS):
        registry.register(PermissionDefinition(
            id=uuid5(NAMESPACE_URL, f"pixtron/permission/planning/{feature}/{action}"),
            module="planning", feature=feature, action=action,
            scopes=frozenset({DataScope.COMPANY}), requires_module=True,
        ))
    for feature, action in sorted(PROJECT_ACTIONS):
        registry.register(PermissionDefinition(
            id=uuid5(NAMESPACE_URL, f"pixtron/permission/projects/{feature}/{action}"),
            module="projects", feature=feature, action=action,
            scopes=frozenset({DataScope.COMPANY}), requires_module=True,
        ))
    for feature, action in sorted(INVENTORY_ACTIONS):
        registry.register(PermissionDefinition(
            id=uuid5(NAMESPACE_URL, f"pixtron/permission/inventory/{feature}/{action}"),
            module="inventory", feature=feature, action=action,
            scopes=frozenset({DataScope.COMPANY}), requires_module=True,
        ))
    return registry
