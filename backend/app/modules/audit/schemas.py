from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator


class AuditQuery(BaseModel):
    model_config = ConfigDict(extra="forbid")
    actor_id: UUID | None = None
    tenant_id: UUID | None = None
    module: str | None = Field(None, max_length=128)
    feature: str | None = Field(None, max_length=128)
    action: str | None = Field(None, max_length=128)
    resource_type: str | None = Field(None, max_length=128)
    resource_id: UUID | None = None
    outcome: Literal["success", "failure"] | None = None
    visibility: Literal["platform", "tenant"] | None = None
    start_at: AwareDatetime | None = None
    end_at: AwareDatetime | None = None
    sort: Literal["newest", "oldest"] = "newest"
    offset: int = Field(0, ge=0)
    limit: int = Field(50, ge=1, le=100)

    @model_validator(mode="after")
    def validate_time_range(self):
        if self.start_at is not None and self.end_at is not None and self.start_at > self.end_at:
            raise ValueError("Start timestamp must be on or before the end timestamp")
        return self


class AuditEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    actor_id: UUID | None
    tenant_id: UUID | None
    module: str
    feature: str
    action: str
    resource_type: str | None
    resource_id: UUID | None
    outcome: Literal["success", "failure"]
    created_at: AwareDatetime
    metadata: dict[str, int]


class AuditPage(BaseModel):
    success: Literal[True] = True
    data: list[AuditEventResponse]
    total: int
    limit: int
    offset: int
