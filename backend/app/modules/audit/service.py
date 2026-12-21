from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime
import re
from threading import RLock
from typing import Literal, Protocol
from uuid import UUID, uuid4

from app.modules.audit.schemas import AuditQuery


Outcome = Literal["success", "failure"]
CODE = re.compile(r"[a-z][a-z0-9_.-]{0,127}")


@dataclass(frozen=True, kw_only=True)
class AuditEvent:
    action: str
    outcome: Outcome
    module: str
    feature: str
    actor_id: UUID | None = None
    tenant_id: UUID | None = None
    resource_type: str | None = None
    resource_id: UUID | None = None
    id: UUID = field(default_factory=uuid4)
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    _metadata: tuple[tuple[str, int], ...] = field(default=(), repr=False)

    @property
    def target_id(self) -> UUID | None:
        return self.resource_id

    @property
    def metadata(self) -> dict[str, int]:
        return dict(self._metadata)


class AuditRecorder(Protocol):
    def record(
        self, action: str, outcome: Outcome, actor_id: UUID | None = None,
        tenant_id: UUID | None = None, target_id: UUID | None = None, *,
        module: str | None = None, feature: str | None = None, resource_type: str | None = None,
        resource_id: UUID | None = None, metadata: Mapping[str, object] | None = None,
    ) -> AuditEvent: ...


class InMemoryAuditService:
    def __init__(self):
        self._events: list[AuditEvent] = []
        self._lock = RLock()

    def record(
        self, action: str, outcome: Outcome, actor_id: UUID | None = None,
        tenant_id: UUID | None = None, target_id: UUID | None = None, *,
        module: str | None = None, feature: str | None = None, resource_type: str | None = None,
        resource_id: UUID | None = None, metadata: Mapping[str, object] | None = None,
    ) -> AuditEvent:
        prefix, _, remainder = action.partition(".")
        module = module if module is not None else (prefix if remainder else "system")
        feature = feature if feature is not None else (remainder.partition(".")[0] or "general")
        for code in (action, module, feature, resource_type):
            if code is not None and not CODE.fullmatch(code):
                raise ValueError("Audit descriptors must be static codes")
        if any(value is not None and not isinstance(value, UUID)
               for value in (actor_id, tenant_id, resource_id, target_id)):
            raise ValueError("Audit identifiers must be UUIDs")
        if outcome not in ("success", "failure"):
            raise ValueError("Invalid audit outcome")
        if resource_id is not None and target_id is not None and resource_id != target_id:
            raise ValueError("Conflicting audit resource IDs")
        metadata = metadata if metadata is not None else {}
        safe_metadata = tuple(
            (key, value) for key, bounds in (("http_status", (100, 599)), ("affected_count", (0, 1000000)))
            if type(value := metadata.get(key)) is int and bounds[0] <= value <= bounds[1]
        )
        event = AuditEvent(
            action=action, outcome=outcome, actor_id=actor_id, tenant_id=tenant_id,
            module=module, feature=feature, resource_type=resource_type,
            resource_id=resource_id if resource_id is not None else target_id, _metadata=safe_metadata,
        )
        with self._lock:
            self._events.append(event)
        return event

    def list_events(self, tenant_id: UUID | None) -> list[AuditEvent]:
        with self._lock:
            return [event for event in self._events if event.tenant_id == tenant_id]

    def query(self, criteria: AuditQuery, allowed: Callable[[AuditEvent], bool]) -> tuple[list[AuditEvent], int]:
        with self._lock:
            snapshot = tuple(self._events)
        authorized = [event for event in snapshot if allowed(event)]
        filters = ("actor_id", "tenant_id", "module", "feature", "action", "resource_type", "resource_id", "outcome")
        matches = [
            event for event in authorized
            if all(getattr(criteria, field) is None or getattr(criteria, field) == getattr(event, field)
                   for field in filters)
            and (criteria.visibility is None or (event.tenant_id is None) == (criteria.visibility == "platform"))
            and (criteria.start_at is None or event.created_at >= criteria.start_at)
            and (criteria.end_at is None or event.created_at <= criteria.end_at)
        ]
        matches.sort(key=lambda event: (event.created_at, event.id), reverse=criteria.sort == "newest")
        return matches[criteria.offset:criteria.offset + criteria.limit], len(matches)
