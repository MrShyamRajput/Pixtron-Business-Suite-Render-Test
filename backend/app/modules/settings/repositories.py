from collections.abc import Callable
from dataclasses import replace
from threading import RLock
from uuid import UUID, uuid4

from app.modules.auth.enums import UserRole
from app.modules.settings.models import DataScope, PermissionDefinition, Role


DEFAULT_NAMES = {
    UserRole.SUPER_ADMIN: "Super Admin",
    UserRole.COMPANY_ADMIN: "Company Admin",
    UserRole.HR: "HR",
    UserRole.MANAGER: "Manager",
    UserRole.EMPLOYEE: "Employee",
}


class RoleConflict(ValueError):
    pass


class InMemoryPermissionRegistry:
    def __init__(self):
        self._definitions: dict[tuple[str, str, str], PermissionDefinition] = {}
        self._ids: set[UUID] = set()
        self._lock = RLock()

    def get(self, key: tuple[str, str, str]) -> PermissionDefinition | None:
        with self._lock:
            return self._definitions.get(key)

    def register(self, definition: PermissionDefinition) -> None:
        key = tuple(part.strip().casefold() for part in definition.key)
        if not all(key) or (not definition.scopes and not definition.platform):
            raise ValueError("Permission key and supported scopes are required")
        with self._lock:
            if key in self._definitions or definition.id in self._ids:
                raise ValueError("Permission key and ID must be unique")
            module, feature, action = key
            self._definitions[key] = replace(definition, module=module, feature=feature, action=action)
            self._ids.add(definition.id)

    def by_id(self, permission_id: UUID) -> PermissionDefinition | None:
        with self._lock:
            return next((value for value in self._definitions.values() if value.id == permission_id), None)

    def list(self) -> list[PermissionDefinition]:
        with self._lock:
            return list(self._definitions.values())


class InMemoryRoleRepository:
    def __init__(self):
        platform = Role(tenant_id=None, code=UserRole.SUPER_ADMIN,
                        name=DEFAULT_NAMES[UserRole.SUPER_ADMIN], protected=True)
        self._roles: dict[UUID | None, dict[UUID, Role]] = {None: {platform.id: platform}}
        self._grants: dict[UUID, dict[UUID, DataScope]] = {}
        self._lock = RLock()

    def _tenant_roles(self, tenant_id: UUID) -> dict[UUID, Role]:
        if tenant_id not in self._roles:
            roles = (
                Role(tenant_id=tenant_id, code=code, name=name, protected=True)
                for code, name in DEFAULT_NAMES.items() if code != UserRole.SUPER_ADMIN
            )
            self._roles[tenant_id] = {role.id: role for role in roles}
        return self._roles[tenant_id]

    def list(self, tenant_id: UUID) -> list[Role]:
        with self._lock:
            return list(self._tenant_roles(tenant_id).values())

    def get(self, tenant_id: UUID, role_id: UUID) -> Role:
        with self._lock:
            role = self._tenant_roles(tenant_id).get(role_id)
            if role is None:
                raise LookupError("Role not found")
            return role

    def find_by_code(self, tenant_id: UUID | None, code: str) -> Role | None:
        with self._lock:
            roles = self._roles[None] if tenant_id is None else self._tenant_roles(tenant_id)
            return next((role for role in roles.values() if role.code == code), None)

    def grants(self, role_id: UUID, defaults: dict[UUID, DataScope] | None = None) -> dict[UUID, DataScope]:
        with self._lock:
            return dict(self._grants.get(role_id, defaults or {}))

    def replace_grants(self, tenant_id: UUID, role_id: UUID, grants: dict[UUID, DataScope]) -> None:
        with self._lock:
            self.get(tenant_id, role_id)
            self._grants[role_id] = dict(grants)

    def create(self, tenant_id: UUID, name: str) -> Role:
        with self._lock:
            roles = self._tenant_roles(tenant_id)
            self._validate_name(roles, name)
            role_id = uuid4()
            role = Role(id=role_id, tenant_id=tenant_id, code=f"custom_{role_id.hex}",
                        name=name, protected=False)
            roles[role_id] = role
            return role

    def rename(self, tenant_id: UUID, role_id: UUID, name: str) -> Role:
        with self._lock:
            role = self.get(tenant_id, role_id)
            if role.protected:
                raise RoleConflict("Protected role metadata cannot be edited")
            roles = self._tenant_roles(tenant_id)
            self._validate_name(roles, name, exclude=role_id)
            updated = replace(role, name=name)
            roles[role_id] = updated
            return updated

    def delete(self, tenant_id: UUID, role_id: UUID, is_assigned: Callable[[str], bool]) -> Role:
        with self._lock:
            role = self.get(tenant_id, role_id)
            if role.protected:
                raise RoleConflict("Default roles cannot be deleted")
            if is_assigned(role.code):
                raise RoleConflict("Role is assigned to one or more users")
            self._grants.pop(role_id, None)
            return self._tenant_roles(tenant_id).pop(role_id)

    @staticmethod
    def _validate_name(roles: dict[UUID, Role], name: str, exclude: UUID | None = None) -> None:
        normalized = name.casefold()
        if normalized in {value.casefold() for value in DEFAULT_NAMES.values()} or any(
            role.id != exclude and role.name.casefold() == normalized for role in roles.values()
        ):
            raise RoleConflict("Role name is reserved or already in use")
