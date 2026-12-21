from uuid import UUID

from app.modules.hr.employees.schemas import EmployeeRecord


class InMemoryEmployeeRepository:
    def __init__(self) -> None:
        self._items: dict[UUID, EmployeeRecord] = {}

    def list(self): return list(self._items.values())
    def get(self, employee_id): return self._items.get(employee_id)
    def save(self, employee): self._items[employee.id] = employee; return employee
