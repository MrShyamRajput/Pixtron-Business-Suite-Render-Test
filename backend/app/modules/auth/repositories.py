from datetime import datetime, UTC
from abc import ABC, abstractmethod
from copy import deepcopy
from threading import RLock
from uuid import UUID
from app.modules.auth.enums import UserRole, UserStatus
from app.modules.auth.models import User


class DuplicateEmailError(ValueError):
    pass


class DuplicateEmployeeError(ValueError):
    pass


class UserRepository(ABC):
    @abstractmethod
    def assign_roles(self, tenant_id: UUID, user_id: UUID, roles: frozenset[str]) -> None:
        pass

    @abstractmethod
    def link_employee(self, tenant_id: UUID, user_id: UUID, employee_id: UUID) -> None:
        pass

    @abstractmethod
    def deactivate_employee(self, tenant_id: UUID, employee_id: UUID) -> UUID | None:
        pass

    @abstractmethod
    def get_by_employee(self, tenant_id: UUID, employee_id: UUID) -> User | None:
        pass

    @abstractmethod
    def reactivate_employee(self, tenant_id: UUID, employee_id: UUID) -> User:
        pass

    @abstractmethod
    def is_role_assigned(self, tenant_id: UUID, role: str) -> bool:
        pass


    @abstractmethod
    def create(self, user: User, *, roles: frozenset[str] | None = None) -> User:
        pass

    @abstractmethod
    def discard_invited_employee(self, tenant_id: UUID, user_id: UUID) -> None:
        pass

    @abstractmethod
    def count_by_status(self, tenant_id: UUID) -> dict[str, int]:
        pass

    @abstractmethod
    def get_by_email(self, email: str) -> User | None:
        pass

    @abstractmethod
    def get_by_id(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
    ) -> User | None:
        pass

    @abstractmethod
    def update(
        self,
        user: User,
        tenant_id: UUID | None,
    ) -> User:
        pass

    @abstractmethod
    def accept_mfa_step(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        step: int,
        secret: str,
    ) -> bool:
        pass

    @abstractmethod
    def enable_mfa(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        secret: str,
        step: int,
    ) -> bool:
        pass

    @abstractmethod
    def activate_invited_user(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        password_hash: str,
    ) -> bool:
        pass

    @abstractmethod
    def replace_password(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        expected_hash: str,
        new_hash: str,
    ) -> bool:
        pass

class InMemoryUserRepository(UserRepository):

    def __init__(self):
        self._users: dict[UUID, User] = {}
        self._role_assignments: dict[UUID, frozenset[str]] = {}
        self._email_index: dict[str, UUID] = {}
        self._lock = RLock()

    def assign_roles(self, tenant_id: UUID, user_id: UUID, roles: frozenset[str]) -> None:
        with self._lock:
            if tenant_id is None:
                raise ValueError("Platform role assignments are protected")
            user = self._tenant_user(tenant_id, user_id)
            if not roles or UserRole.SUPER_ADMIN in roles:
                raise ValueError("A tenant user requires at least one tenant role")
            if UserRole.COMPANY_ADMIN not in roles:
                self._protect_last_admin(user)
            self._role_assignments[user.id] = frozenset(roles)
            user.updated_at = datetime.now(UTC)

    def _roles_for(self, user: User) -> frozenset[str]:
        return self._role_assignments.setdefault(user.id, frozenset({user.role}))

    def _snapshot(self, user: User) -> User:
        snapshot = deepcopy(user)
        snapshot.roles = self._roles_for(user)
        if UserRole.COMPANY_ADMIN in snapshot.roles:
            snapshot.role = UserRole.COMPANY_ADMIN
        elif user.role not in snapshot.roles:
            snapshot.role = min(snapshot.roles)
        return snapshot

    def _tenant_user(self, tenant_id: UUID, user_id: UUID) -> User:
        user = self._users.get(user_id)
        if user is None or user.tenant_id != tenant_id:
            raise LookupError("User not found")
        return user

    def _protect_last_admin(self, user: User) -> None:
        if user.status == UserStatus.ACTIVE and UserRole.COMPANY_ADMIN in self._roles_for(user) and not any(
            other.id != user.id and other.tenant_id == user.tenant_id
            and UserRole.COMPANY_ADMIN in self._roles_for(other) and other.status == UserStatus.ACTIVE
            for other in self._users.values()
        ):
            raise ValueError("Cannot remove the last active Company Admin")

    def link_employee(self, tenant_id: UUID, user_id: UUID, employee_id: UUID) -> None:
        with self._lock:
            user = self._tenant_user(tenant_id, user_id)
            if user.employee_id is not None and user.employee_id != employee_id:
                raise ValueError("User is already linked to an employee")
            self._ensure_employee_unique(tenant_id, employee_id, user.id)
            user.employee_id = employee_id
            user.updated_at = datetime.now(UTC)

    def _ensure_employee_unique(self, tenant_id: UUID, employee_id: UUID, user_id: UUID) -> None:
        if any(other.id != user_id and other.tenant_id == tenant_id and other.employee_id == employee_id
               for other in self._users.values()):
            raise DuplicateEmployeeError("Employee already has a login account")

    def deactivate_employee(self, tenant_id: UUID, employee_id: UUID) -> UUID | None:
        with self._lock:
            user = self._employee_user(tenant_id, employee_id)
            if user is None:
                return None
            user.status = UserStatus.INACTIVE
            user.updated_at = datetime.now(UTC)
            return user.id

    def _employee_user(self, tenant_id: UUID, employee_id: UUID) -> User | None:
        return next((user for user in self._users.values()
                     if user.tenant_id == tenant_id and user.employee_id == employee_id), None)

    def get_by_employee(self, tenant_id: UUID, employee_id: UUID) -> User | None:
        with self._lock:
            user = self._employee_user(tenant_id, employee_id)
            return self.get_by_id(user.id, tenant_id) if user else None

    def reactivate_employee(self, tenant_id: UUID, employee_id: UUID) -> User:
        with self._lock:
            user = self._employee_user(tenant_id, employee_id)
            if user is None:
                raise LookupError("Employee account not found")
            if self._roles_for(user) & {UserRole.SUPER_ADMIN, UserRole.COMPANY_ADMIN}:
                raise ValueError("Protected accounts require a separate recovery workflow")
            if user.status != UserStatus.INACTIVE:
                raise ValueError("Employee account is not inactive")
            user.status = UserStatus.ACTIVE if user.password_hash else UserStatus.INVITED
            user.updated_at = datetime.now(UTC)
            return self.get_by_id(user.id, tenant_id)

    def is_role_assigned(self, tenant_id: UUID, role: str) -> bool:
        with self._lock:
            return any(user.tenant_id == tenant_id and role in self._roles_for(user) for user in self._users.values())

    def create(self, user: User, *, roles: frozenset[str] | None = None) -> User:
        email = user.email.strip().lower()

        with self._lock:
            if email in self._email_index:
                raise DuplicateEmailError(
                    "Email already registered"
                )

            if user.id in self._users:
                raise ValueError("User ID already exists")

            if user.employee_id is not None:
                if user.tenant_id is None:
                    raise ValueError("Platform account cannot link an employee")
                self._ensure_employee_unique(user.tenant_id, user.employee_id, user.id)

            stored_user = deepcopy(user)
            if (stored_user.role == UserRole.SUPER_ADMIN) != (stored_user.tenant_id is None):
                raise ValueError("Platform role must remain platform-scoped")
            stored_user.email = email
            stored_user.roles = frozenset()

            initial_roles = frozenset({stored_user.role}) if roles is None else frozenset(roles)
            if not initial_roles or stored_user.role not in initial_roles or (
                stored_user.tenant_id is None and initial_roles != {UserRole.SUPER_ADMIN}
            ) or (stored_user.tenant_id is not None and UserRole.SUPER_ADMIN in initial_roles):
                raise ValueError("Invalid initial roles")
            self._users[user.id] = stored_user
            self._role_assignments[user.id] = initial_roles
            self._email_index[email] = user.id

            return self._snapshot(stored_user)

    def discard_invited_employee(self, tenant_id: UUID, user_id: UUID) -> None:
        with self._lock:
            user = self._tenant_user(tenant_id, user_id)
            if user.status != UserStatus.INVITED or user.employee_id is None:
                raise ValueError("Only newly invited employee accounts can be discarded")
            del self._users[user_id]
            del self._email_index[user.email]
            del self._role_assignments[user_id]

    def count_by_status(self, tenant_id: UUID) -> dict[str, int]:
        with self._lock:
            counts = dict.fromkeys((status.value for status in UserStatus), 0)
            for user in self._users.values():
                if user.tenant_id == tenant_id:
                    counts[user.status] += 1
            return counts

    def get_by_email(self, email: str) -> User | None:
        email = email.strip().lower()

        with self._lock:
            user_id = self._email_index.get(email)

            if user_id is None:
                return None

            return self._snapshot(self._users[user_id])

    def get_by_id(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
    ) -> User | None:

        with self._lock:
            user = self._users.get(user_id)

            if user is None:
                return None

            if user.tenant_id != tenant_id:
                return None

            return self._snapshot(user)

    def update(
        self,
        user: User,
        tenant_id: UUID | None,
    ) -> User:

        with self._lock:
            existing = self._users.get(user.id)

            if existing is None:
                raise ValueError("User not found")

            if existing.tenant_id != tenant_id:
                raise ValueError("User not found")

            if user.tenant_id != existing.tenant_id:
                raise ValueError("Tenant cannot be changed")

            current = self._snapshot(existing)
            if user.role != current.role or (user.roles and user.roles != current.roles):
                raise ValueError("Role cannot be changed")

            if user.email != existing.email:
                raise ValueError("Email cannot be changed")

            if user.employee_id != existing.employee_id:
                raise ValueError("Employee link cannot be changed")
            if existing.employee_id is not None and existing.status == UserStatus.INACTIVE and user.status != existing.status:
                raise ValueError("Inactive employee login cannot be reactivated by a generic update")

            updated_user = deepcopy(user)
            updated_user.role = existing.role
            updated_user.roles = frozenset()
            updated_user.mfa_enabled = existing.mfa_enabled
            updated_user.mfa_secret = existing.mfa_secret
            updated_user.mfa_last_used_step = (
                existing.mfa_last_used_step
            )
            updated_user.updated_at = datetime.now(UTC)

            self._users[user.id] = updated_user

            return self._snapshot(updated_user)

    def accept_mfa_step(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        step: int,
        secret: str,
    ) -> bool:

        with self._lock:
            user = self._users.get(user_id)

            if (
                user is None
                or user.tenant_id != tenant_id
                or user.status != "active"
                or not user.mfa_enabled
                or user.mfa_secret != secret
            ):
                return False

            if (
                user.mfa_last_used_step is not None
                and step <= user.mfa_last_used_step
            ):
                return False

            user.mfa_last_used_step = step
            user.updated_at = datetime.now(UTC)

            return True

    def enable_mfa(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        secret: str,
        step: int,
    ) -> bool:

        with self._lock:
            user = self._users.get(user_id)

            if (
                user is None
                or user.tenant_id != tenant_id
                or user.status != "active"
                or user.mfa_enabled
                or not secret
                or step < 0
            ):
                return False

            user.mfa_secret = secret
            user.mfa_enabled = True
            user.mfa_last_used_step = step
            user.updated_at = datetime.now(UTC)

            return True

    def activate_invited_user(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        password_hash: str,
    ) -> bool:

        with self._lock:
            user = self._users.get(user_id)

            if (
                user is None
                or user.tenant_id != tenant_id
                or user.status != UserStatus.INVITED
                or user.password_hash is not None
            ):
                return False

            user.password_hash = password_hash
            user.status = UserStatus.ACTIVE
            user.updated_at = datetime.now(UTC)

            return True

    def replace_password(
        self,
        user_id: UUID,
        tenant_id: UUID | None,
        expected_hash: str,
        new_hash: str,
    ) -> bool:

        with self._lock:
            user = self._users.get(user_id)

            if (
                user is None
                or user.tenant_id != tenant_id
                or user.status != UserStatus.ACTIVE
                or user.password_hash != expected_hash
            ):
                return False

            user.password_hash = new_hash
            user.updated_at = datetime.now(UTC)

            return True
