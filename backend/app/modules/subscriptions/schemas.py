from datetime import date
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.modules.subscriptions.models import SubscriptionAssignment


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


Price = Annotated[Decimal, Field(ge=0, allow_inf_nan=False)]


class ModuleCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: Name
    name: Name


class PlanCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name
    price: Price | None = None
    billing_cycle: Name | None = None
    module_ids: tuple[UUID, ...] = ()


class PlanUpdate(PlanCreate):
    name: Name | None = None

    @model_validator(mode="after")
    def validate_name(self):
        if "name" in self.model_fields_set and self.name is None:
            raise ValueError("Plan name cannot be null")
        return self


class PlanResponse(PlanCreate):
    model_config = ConfigDict(from_attributes=True)
    id: UUID


class AssignmentInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    plan_id: UUID
    start_date: date
    expiry_date: date

    @model_validator(mode="after")
    def validate_dates(self):
        self.to_assignment()
        return self

    def to_assignment(self) -> SubscriptionAssignment:
        return SubscriptionAssignment(**self.model_dump())
