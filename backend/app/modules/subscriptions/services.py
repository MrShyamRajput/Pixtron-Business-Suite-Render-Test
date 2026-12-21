from decimal import Decimal
from uuid import UUID

from app.modules.subscriptions.models import CatalogModule, SubscriptionAssignment, SubscriptionPlan
from app.modules.subscriptions.repositories import InMemoryModuleRepository, ModuleRepository, PlanRepository


class SubscriptionService:
    def __init__(self, plans: PlanRepository, modules: ModuleRepository | None = None):
        self.plans = plans
        self.modules = modules if modules is not None else InMemoryModuleRepository()

    def create_module(self, code: str, name: str) -> CatalogModule:
        return self.modules.create(CatalogModule(code=code.strip().casefold(), name=name.strip()))

    def list_modules(self) -> list[CatalogModule]:
        return self.modules.list()

    def create_plan(
        self, name: str, price: Decimal | None = None, billing_cycle: str | None = None,
        module_ids: tuple[UUID, ...] = (),
    ) -> SubscriptionPlan:
        self._validate_plan_fields(price, module_ids)
        return self.plans.create(SubscriptionPlan(
            name=name, price=price, billing_cycle=billing_cycle, module_ids=module_ids,
        ))

    def update_plan(self, plan_id: UUID, **changes) -> SubscriptionPlan:
        self._validate_plan_fields(changes.get("price"), changes.get("module_ids", ()))
        return self.plans.update(plan_id, **changes)

    def _validate_plan_fields(self, price: Decimal | None, module_ids: tuple[UUID, ...]) -> None:
        if price is not None and (not price.is_finite() or price < 0):
            raise ValueError("Plan price must be finite and non-negative")
        if len(set(module_ids)) != len(module_ids):
            raise ValueError("Module IDs must be unique within a plan")
        if len(self.modules.get_many(module_ids)) != len(module_ids):
            raise ValueError("Plan contains an unknown module ID")

    def allowed_modules(self, plan_id: UUID) -> list[CatalogModule]:
        plan = self.plans.get(plan_id)
        return self.modules.get_many(plan.module_ids) if plan is not None else []

    def list_plans(self) -> list[SubscriptionPlan]:
        return self.plans.list()

    def validate_assignment(self, assignment: SubscriptionAssignment):
        if self.plans.get(assignment.plan_id) is None:
            raise ValueError("Subscription plan not found")
