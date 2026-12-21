from uuid import UUID

from app.modules.hr.leave.schemas import HolidayRecord, LeaveRecord


class InMemoryLeaveRepository:
    def __init__(self):
        self._leaves: dict[UUID, LeaveRecord] = {}
        self._holidays: dict[UUID, HolidayRecord] = {}

    def leaves(self):
        return [row.model_copy(deep=True) for row in self._leaves.values()]

    def get_leave(self, leave_id):
        row = self._leaves.get(leave_id)
        return row.model_copy(deep=True) if row else None

    def save_leave(self, row):
        self._leaves[row.id] = row.model_copy(deep=True)
        return row.model_copy(deep=True)

    def holidays(self):
        return [row.model_copy(deep=True) for row in self._holidays.values()]

    def get_holiday(self, holiday_id):
        row = self._holidays.get(holiday_id)
        return row.model_copy(deep=True) if row else None

    def save_holiday(self, row):
        self._holidays[row.id] = row.model_copy(deep=True)
        return row.model_copy(deep=True)

    def delete_holiday(self, holiday_id):
        return self._holidays.pop(holiday_id, None)
