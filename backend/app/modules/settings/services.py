from collections.abc import Callable
from threading import RLock
from uuid import UUID

from fastapi import HTTPException

from app.modules.audit.service import InMemoryAuditService
from app.modules.auth.enums import UserRole, UserStatus
from app.modules.auth.mfa_challenges import InMemoryMFAChallengeRepository
from app.modules.auth.models import User
from app.modules.auth.repositories import UserRepository
from app.modules.auth.session_repository import SessionRepository
from app.modules.hr.catalog import HR_DEFAULTS
from app.modules.resources.catalog import RESOURCE_DEFAULTS
from app.modules.crm.catalog import CRM_DEFAULTS
from app.modules.planning.catalog import PLANNING_DEFAULTS
from app.modules.projects.catalog import PROJECTS_DEFAULTS
from app.modules.inventory.catalog import INVENTORY_DEFAULTS
from app.modules.settings.catalog import DEFAULT_KEYS
from app.modules.settings.hr import HRDirectory
from app.modules.settings.models import DataScope
from app.modules.settings.repositories import InMemoryPermissionRegistry, InMemoryRoleRepository, RoleConflict
from app.modules.settings.scopes import active_membership


ADMIN_ROLES = {UserRole.SUPER_ADMIN, UserRole.COMPANY_ADMIN}


class SettingsService:
    def __init__(
        self, roles: InMemoryRoleRepository, permissions: InMemoryPermissionRegistry,
        users: UserRepository, sessions: SessionRepository, challenges: InMemoryMFAChallengeRepository,
        audit: InMemoryAuditService, lock: RLock, invite_employee: Callable[[User], None],
        hr: HRDirectory | None = None,
        revoke_account_tokens: Callable[[UUID, UUID], int] | None = None,
    ):
        self.roles = roles
        self.permissions = permissions
        self.users = users
        self.sessions = sessions
        self.challenges = challenges
        self.audit = audit
        self.lock = lock
        self.hr = hr
        self.invite_employee = invite_employee
        self.revoke_account_tokens = revoke_account_tokens
        self._delegates: set[tuple[UUID, UUID]] = set()
        self._onboarding_delegates: set[tuple[UUID, UUID]] = set()

    def _current(self, actor: User) -> User:
        current = self.users.get_by_id(actor.id, actor.tenant_id)
        if current is None or current.status != UserStatus.ACTIVE:
            raise HTTPException(403, "Access denied")
        return current

    def grants(self, tenant_id: UUID | None, code: str) -> dict[UUID, DataScope | None]:
        defaults = DEFAULT_KEYS.get(code)
        if defaults is not None:
            role = self.roles.find_by_code(tenant_id, code)
            if role is None:
                return {}
            grants = {
                definition.id: None if tenant_id is None else DataScope.COMPANY
                for definition in self.permissions.list() if definition.key in defaults
            }
            return grants | self._hr_default_grants(code)
        role = self.roles.find_by_code(tenant_id, code)
        return self.roles.grants(role.id, self._hr_default_grants(code)) if role else {}

    def _hr_default_grants(self, code: str) -> dict[UUID, DataScope]:
        grants = {
            definition.id: scope
            for (feature, action), scope in HR_DEFAULTS.get(code, {}).items()
            if (definition := self.permissions.get(("hr", feature, action))) is not None
        }
        grants.update({
            definition.id: scope
            for (feature, action), scope in RESOURCE_DEFAULTS.get(code, {}).items()
            if (definition := self.permissions.get(("resources", feature, action))) is not None
        })
        grants.update({
            definition.id: scope
            for (feature, action), scope in CRM_DEFAULTS.get(code, {}).items()
            if (definition := self.permissions.get(("crm", feature, action))) is not None
        })
        grants.update({
            definition.id: scope
            for (feature, action), scope in PLANNING_DEFAULTS.get(code, {}).items()
            if (definition := self.permissions.get(("planning", feature, action))) is not None
        })
        grants.update({
            definition.id: scope
            for (feature, action), scope in PROJECTS_DEFAULTS.get(code, {}).items()
            if (definition := self.permissions.get(("projects", feature, action))) is not None
        })
        grants.update({
            definition.id: scope
            for (feature, action), scope in INVENTORY_DEFAULTS.get(code, {}).items()
            if (definition := self.permissions.get(("inventory", feature, action))) is not None
        })
        return grants

    def grant_pairs(self, tenant_id: UUID | None, role_codes: frozenset[str]):
        return {
            pair for code in role_codes
            for pair in self.grants(tenant_id, code).items()
        }

    def replace_grants(self, tenant_id: UUID, role_id: UUID, grants: list[tuple[UUID, DataScope]]):
        with self.lock:
            role = self.roles.get(tenant_id, role_id)
            if role.code in ADMIN_ROLES:
                raise HTTPException(403, "Administrative privileges are protected")
            result = dict(grants)
            if len(result) != len(grants):
                raise HTTPException(422, "Duplicate permission")
            for permission_id, scope in result.items():
                definition = self.permissions.by_id(permission_id)
                if definition is None:
                    raise HTTPException(422, "Unknown permission")
                if definition.protected or definition.platform:
                    raise HTTPException(403, "Administrative privileges are protected")
                if scope not in definition.scopes:
                    raise HTTPException(422, "Unsupported scope")
            self.roles.replace_grants(tenant_id, role.id, result)
            return result

    def delete_role(self, tenant_id: UUID, role_id: UUID):
        with self.lock:
            return self.roles.delete(
                tenant_id, role_id, lambda code: self.users.is_role_assigned(tenant_id, code),
            )

    def delegate(self, actor: User, user_id: UUID, enabled: bool) -> None:
        with self.lock:
            actor = self._current(actor)
            tenant_id = actor.tenant_id
            if tenant_id is None or not actor.has_role(UserRole.COMPANY_ADMIN) or actor.id == user_id:
                raise HTTPException(403, "Access denied")
            target = self.users.get_by_id(user_id, tenant_id)
            if target is None:
                raise LookupError("User not found")
            if target.role_codes.intersection(ADMIN_ROLES) or target.status != UserStatus.ACTIVE:
                raise HTTPException(403, "Delegation requires an active ordinary user")
            key = (tenant_id, user_id)
            if enabled:
                self._delegates.add(key)
            else:
                self._delegates.discard(key)
                self._onboarding_delegates.discard(key)

    def allow_employee_onboarding(self, actor: User, user_id: UUID, enabled: bool) -> None:
        with self.lock:
            actor = self._current(actor)
            tenant_id = actor.tenant_id
            if tenant_id is None or not actor.has_role(UserRole.COMPANY_ADMIN) or actor.id == user_id:
                raise HTTPException(403, "Access denied")
            target = self.users.get_by_id(user_id, tenant_id)
            if target is None:
                raise LookupError("User not found")
            key = (tenant_id, user_id)
            if enabled:
                if target.status != UserStatus.ACTIVE or target.role_codes & ADMIN_ROLES or key not in self._delegates:
                    raise HTTPException(403, "Ordinary role assignment authority required")
                self._onboarding_delegates.add(key)
            else:
                self._onboarding_delegates.discard(key)

    def onboard_employee(
        self, actor: User, employee_id: UUID, name: str, email: str, role_ids: list[UUID],
    ) -> User:
        with self.lock:
            actor = self.require_employee_onboarding(actor)
            tenant_id = actor.tenant_id
            company_admin = actor.has_role(UserRole.COMPANY_ADMIN)
            if self.hr is None:
                raise HTTPException(503, "HR directory unavailable")
            membership = active_membership(self.hr, tenant_id, employee_id)
            email = email.strip().lower()
            if membership is None or not membership.login_email or membership.login_email.strip().lower() != email:
                raise HTTPException(403, "Employee identity could not be verified")
            roles = self._resolve_roles(tenant_id, role_ids)
            proposed = frozenset(role.code for role in roles)
            if proposed & ADMIN_ROLES:
                raise HTTPException(403, "Administrative roles cannot be assigned during onboarding")
            if not company_admin and not self.grant_pairs(tenant_id, proposed) <= self.grant_pairs(tenant_id, actor.role_codes):
                raise HTTPException(403, "Role assignment is outside your authority")
            account = self.users.create(
                User(name=name, email=email, tenant_id=tenant_id, employee_id=employee_id,
                     role=min(proposed), status=UserStatus.INVITED),
                roles=proposed,
            )
            try:
                self.invite_employee(account)
            except Exception:
                self.users.discard_invited_employee(tenant_id, account.id)
                raise
            return account

    def require_employee_onboarding(self, actor: User) -> User:
        actor = self._current(actor)
        key = (actor.tenant_id, actor.id)
        if actor.tenant_id is None or not (
            actor.has_role(UserRole.COMPANY_ADMIN) or key in self._delegates and key in self._onboarding_delegates
        ):
            raise HTTPException(403, "Employee onboarding is not permitted")
        if not self.employee_auth_allowed(actor):
            raise HTTPException(403, "Employee relationship could not be verified")
        return actor

    def reactivate_employee_account(self, actor: User, employee_id: UUID) -> User:
        with self.lock:
            actor = self._current(actor)
            tenant_id = actor.tenant_id
            if tenant_id is None or not actor.has_role(UserRole.COMPANY_ADMIN) or not self.employee_auth_allowed(actor):
                raise HTTPException(403, "Company administrator required")
            account = self.users.get_by_employee(tenant_id, employee_id)
            if account is None:
                raise LookupError("Employee account not found")
            if account.role_codes & ADMIN_ROLES:
                raise HTTPException(403, "Protected accounts require a separate recovery workflow")
            if not self.employee_auth_allowed(account):
                raise HTTPException(403, "Employee identity could not be verified")
            if account.status != UserStatus.INACTIVE:
                raise HTTPException(409, "Employee account is not inactive")
            self._revoke(account.tenant_id, account.id, "employee_reactivated")
            if self.revoke_account_tokens is not None:
                self.revoke_account_tokens(account.id, tenant_id)
            account = self.users.reactivate_employee(tenant_id, employee_id)
            if account.status == UserStatus.INVITED:
                try:
                    self.invite_employee(account)
                except Exception:
                    self.users.deactivate_employee(tenant_id, employee_id)
                    raise
            return account

    def employee_auth_allowed(self, user: User) -> bool:
        if user.employee_id is None:
            return bool(user.role_codes & ADMIN_ROLES)
        if user.tenant_id is None:
            return False
        membership = active_membership(self.hr, user.tenant_id, user.employee_id)
        return (
            membership is not None and membership.login_email is not None
            and membership.login_email.strip().lower() == user.email
        )

    def _resolve_roles(self, tenant_id: UUID, role_ids: list[UUID]):
        if not role_ids or len(set(role_ids)) != len(role_ids):
            raise HTTPException(422, "Supply one or more unique role IDs")
        return [self.roles.get(tenant_id, role_id) for role_id in role_ids]

    def assign_role(self, actor: User, tenant_id: UUID, user_id: UUID, role_id: UUID):
        return self.assign_roles(actor, tenant_id, user_id, [role_id], legacy=True)[0]

    def assign_roles(
        self, actor: User, tenant_id: UUID, user_id: UUID, role_ids: list[UUID], *, legacy: bool = False,
    ):
        with self.lock:
            actor = self._current(actor)
            platform = actor.tenant_id is None and actor.has_role(UserRole.SUPER_ADMIN)
            tenant_admin = actor.tenant_id == tenant_id and actor.has_role(UserRole.COMPANY_ADMIN)
            delegated = actor.tenant_id == tenant_id and (tenant_id, actor.id) in self._delegates
            if actor.id == user_id or not (platform or tenant_admin or delegated):
                raise HTTPException(403, "Access denied")
            target = self.users.get_by_id(user_id, tenant_id)
            if target is None:
                raise LookupError("User not found")
            roles = self._resolve_roles(tenant_id, role_ids)
            existing = target.role_codes
            proposed = frozenset(role.code for role in roles)
            protected_target = bool((existing | proposed) & ADMIN_ROLES)
            if protected_target != platform:
                raise HTTPException(403, "Role assignment is outside your authority")
            if delegated and not tenant_admin:
                ceiling = self.grant_pairs(tenant_id, actor.role_codes)
                if (
                    (tenant_id, target.id) in self._delegates
                    or not self.grant_pairs(tenant_id, existing) <= ceiling
                    or not self.grant_pairs(tenant_id, proposed) <= ceiling
                ):
                    raise HTTPException(403, "Role assignment is outside your authority")
            if legacy and len(existing) > 1:
                raise RoleConflict("Use role_ids to replace a multi-role assignment")
            if existing == proposed:
                return roles
            try:
                self.users.assign_roles(tenant_id, user_id, proposed)
            except ValueError as error:
                raise RoleConflict(str(error)) from None
            self._delegates.discard((tenant_id, user_id))
            self._onboarding_delegates.discard((tenant_id, user_id))
            self._revoke(tenant_id, user_id, "role_reassigned")
            return roles

    def link_employee(self, tenant_id: UUID, user_id: UUID, employee_id: UUID) -> None:
        with self.lock:
            outcome = "failure"
            try:
                if active_membership(self.hr, tenant_id, employee_id) is None:
                    raise ValueError("Active HR employee relationship could not be verified")
                self.users.link_employee(tenant_id, user_id, employee_id)
                outcome = "success"
            finally:
                self.audit.record(action="settings.link_employee", outcome=outcome,
                                  tenant_id=tenant_id, resource_id=user_id, resource_type="user",
                                  feature="employee_account")

    def employee_deactivated(self, tenant_id: UUID, employee_id: UUID, *, reason: str = "employee_deactivated") -> None:
        with self.lock:
            user_id = self.users.deactivate_employee(tenant_id, employee_id)
            if user_id is not None:
                self._delegates.discard((tenant_id, user_id))
                self._onboarding_delegates.discard((tenant_id, user_id))
                self._revoke(tenant_id, user_id, reason)
                if self.revoke_account_tokens is not None:
                    self.revoke_account_tokens(user_id, tenant_id)
            self.audit.record(action="settings.employee_deactivated", outcome="success",
                              tenant_id=tenant_id, resource_id=user_id or employee_id,
                              resource_type="user" if user_id else "employee", feature="employee_account")

    def _revoke(self, tenant_id: UUID, user_id: UUID, reason: str) -> None:
        self.sessions.revoke_all(user_id, tenant_id, reason)
        self.challenges.invalidate_for_user(user_id, tenant_id)
