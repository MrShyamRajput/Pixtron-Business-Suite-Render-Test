from __future__ import annotations

from collections.abc import Callable
from dataclasses import replace
from threading import RLock
from typing import Protocol
from uuid import UUID

from app.modules.subscriptions.models import CatalogModule, RenewalRequest, SubscriptionPlan


class PlanRepository(Protocol):
    def create(self, plan: SubscriptionPlan) -> SubscriptionPlan: ...
    def get(self, plan_id: UUID) -> SubscriptionPlan | None: ...
    def list(self) -> list[SubscriptionPlan]: ...
    def update(self, plan_id: UUID, **changes) -> SubscriptionPlan: ...


class InMemoryPlanRepository:
    def __init__(self):
        self._plans: dict[UUID, SubscriptionPlan] = {}
        self._lock = RLock()

    def create(self, plan: SubscriptionPlan) -> SubscriptionPlan:
        with self._lock:
            self._plans[plan.id] = plan
            return plan

    def get(self, plan_id: UUID) -> SubscriptionPlan | None:
        with self._lock:
            return self._plans.get(plan_id)

    def list(self) -> list[SubscriptionPlan]:
        with self._lock:
            return list(self._plans.values())

    def update(self, plan_id: UUID, **changes) -> SubscriptionPlan:
        with self._lock:
            previous = self._plans.get(plan_id)
            if previous is None:
                raise LookupError("Subscription plan not found")
            updated = replace(previous, **changes)
            self._plans[plan_id] = updated
            return updated


class DuplicateModuleError(ValueError):
    pass


class ModuleRepository(Protocol):
    def create(self, module: CatalogModule) -> CatalogModule: ...
    def list(self) -> list[CatalogModule]: ...
    def get_many(self, module_ids: tuple[UUID, ...]) -> list[CatalogModule]: ...


class InMemoryModuleRepository:
    def __init__(self):
        self._modules: dict[UUID, CatalogModule] = {}
        self._codes: set[str] = set()
        self._names: set[str] = set()
        self._lock = RLock()

    def create(self, module: CatalogModule) -> CatalogModule:
        with self._lock:
            code = module.code.casefold()
            name = module.name.casefold()
            if module.id in self._modules or code in self._codes or name in self._names:
                raise DuplicateModuleError("Module ID, code, and name must be unique")
            self._modules[module.id] = module
            self._codes.add(code)
            self._names.add(name)
            return module

    def list(self) -> list[CatalogModule]:
        with self._lock:
            return list(self._modules.values())

    def get_many(self, module_ids: tuple[UUID, ...]) -> list[CatalogModule]:
        with self._lock:
            return [self._modules[module_id] for module_id in module_ids if module_id in self._modules]


class RenewalConflict(ValueError):
    pass


class InMemoryRenewalRepository:
    def __init__(self):
        self._requests: dict[UUID, RenewalRequest] = {}
        self._pending: set[UUID] = set()
        self._lock = RLock()

    def create(self, request: RenewalRequest) -> RenewalRequest:
        with self._lock:
            if request.tenant_id in self._pending:
                raise RenewalConflict("Company already has a pending renewal request")
            self._requests[request.id] = request
            self._pending.add(request.tenant_id)
            return request

    def get(self, request_id: UUID, tenant_id: UUID | None = None) -> RenewalRequest:
        with self._lock:
            request = self._requests.get(request_id)
            if request is None or (tenant_id is not None and request.tenant_id != tenant_id):
                raise LookupError("Renewal request not found")
            return request

    def list(self, tenant_id: UUID | None = None) -> list[RenewalRequest]:
        with self._lock:
            return [request for request in self._requests.values()
                    if tenant_id is None or request.tenant_id == tenant_id]

    def decide(self, request_id: UUID, transition: Callable[[RenewalRequest], RenewalRequest]) -> RenewalRequest:
        with self._lock:
            request = self.get(request_id)
            if request.status != "pending":
                raise RenewalConflict("Renewal request has already been decided")
            updated = transition(request)
            self._requests[request.id] = updated
            self._pending.remove(request.tenant_id)
            return updated
