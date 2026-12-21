from uuid import UUID

from app.modules.hr.departments.schemas import DepartmentRecord, TeamRecord


class InMemoryDepartmentRepository:
    def __init__(self) -> None:
        self._departments: dict[UUID, DepartmentRecord] = {}
        self._teams: dict[UUID, TeamRecord] = {}

    def list(self): return list(self._departments.values())
    def get(self, department_id): return self._departments.get(department_id)
    def save(self, department): self._departments[department.id] = department; return department
    def teams(self): return list(self._teams.values())
    def get_team(self, team_id): return self._teams.get(team_id)
    def save_team(self, team): self._teams[team.id] = team; return team
