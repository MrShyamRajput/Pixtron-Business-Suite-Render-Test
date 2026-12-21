from uuid import UUID

from app.modules.hr.attendance.schemas import AttendancePolicy, AttendanceRecord


class InMemoryAttendanceRepository:
    def __init__(self):
        self._items: dict[UUID, AttendanceRecord] = {}
        self.policy: AttendancePolicy | None = None
        self.policy_snapshots: dict[UUID, AttendancePolicy] = {}

    def list(self) -> list[AttendanceRecord]:
        return [item.model_copy(deep=True) for item in self._items.values()]

    def get(self, attendance_id: UUID) -> AttendanceRecord | None:
        item = self._items.get(attendance_id)
        return item.model_copy(deep=True) if item else None

    def save(self, item: AttendanceRecord) -> AttendanceRecord:
        self._items[item.id] = item.model_copy(deep=True)
        return item.model_copy(deep=True)
