from uuid import UUID
from app.modules.hr.common import utc_now
from app.modules.hr.errors import HRConflict, HRNotFound, HRRuleError
from app.modules.hr.departments.schemas import DepartmentRecord, TeamRecord

class DepartmentsService:

    def _department(self, department_id: UUID) -> DepartmentRecord:
        item = self.repository.get_department(department_id)
        if not item or item.archived:
            raise HRNotFound('Department not found')
        return item

    def create_department(self, data):
        if data.managerId:
            self._employee(data.managerId)
        if data.code and any((not x.archived and x.code and (x.code.casefold() == data.code.casefold()) for x in self.repository.departments())):
            raise HRConflict('Department code already exists')
        if any((not x.archived and x.name.casefold() == data.name.casefold() for x in self.repository.departments())):
            raise HRConflict('Department name already exists')
        now = utc_now()
        row = DepartmentRecord(**data.model_dump(), createdAt=now, updatedAt=now)
        self.repository.save_department(row)
        return row

    def list_departments(self, visible=lambda row: True):
        rows = (row for row in self.repository.departments() if not row.archived and visible(row))
        return sorted(rows, key=lambda row: row.name.casefold())

    def update_department(self, department_id, data):
        old = self._department(department_id)
        changes = data.model_dump(exclude_unset=True)
        if changes.get('managerId') is not None:
            self._employee(changes['managerId'])
        if changes.get('code') and any((x.id != department_id and (not x.archived) and x.code and (x.code.casefold() == changes['code'].casefold()) for x in self.repository.departments())):
            raise HRConflict('Department code already exists')
        row = old.model_copy(update=changes | {'updatedAt': utc_now()})
        self.repository.save_department(row)
        return row

    def archive_department(self, department_id):
        old = self._department(department_id)
        if any((not x.archived and x.departmentId == department_id for x in self.repository.employees())):
            raise HRConflict('Reassign or archive department employees before archiving')
        row = old.model_copy(update={'archived': True, 'updatedAt': utc_now()})
        self.repository.save_department(row)
        return row

    def department_employees(self, department_id):
        self._department(department_id)
        return [x for x in self.repository.employees() if not x.archived and x.departmentId == department_id]

    def set_department_manager(self, department_id, manager_id):
        old = self._department(department_id)
        if manager_id:
            self._employee(manager_id)
        row = old.model_copy(update={'managerId': manager_id, 'updatedAt': utc_now()})
        self.repository.save_department(row)
        return row

    def create_team(self, data):
        department = self._department(data.departmentId)
        if department.archived:
            raise HRRuleError('Cannot create a team in an inactive department')
        if data.managerId:
            manager = self._employee(data.managerId)
            if manager.departmentId != data.departmentId:
                raise HRRuleError("Team leader must belong to the team's department")
        if data.code and any((not x.archived and x.code and (x.code.casefold() == data.code.casefold()) for x in self.repository.teams())):
            raise HRConflict('Team code already exists')
        now = utc_now()
        row = TeamRecord(**data.model_dump(), createdAt=now, updatedAt=now)
        if not row.code:
            row = row.model_copy(update={'code': f'TEAM-{row.id.hex[:8].upper()}'})
        self.repository.save_team(row)
        return row

    def list_teams(self, department_id=None, status=None, search=None, page=1, limit=100, visible=lambda row: True):
        rows = [x for x in self.repository.teams() if not x.archived and visible(x)]
        if department_id:
            rows = [x for x in rows if x.departmentId == department_id]
        if status:
            rows = [x for x in rows if x.status == status]
        if search:
            term = search.casefold()
            rows = [x for x in rows if term in x.name.casefold() or term in (x.code or '').casefold()]
        rows.sort(key=lambda x: x.name.casefold())
        return (rows[(page - 1) * limit:page * limit], len(rows))

    def get_team(self, team_id):
        row = self.repository.get_team(team_id)
        if not row or row.archived:
            raise HRNotFound('Team not found')
        return row

    def update_team(self, team_id, data):
        old = self.get_team(team_id)
        changes = data.model_dump(exclude_unset=True)
        if changes.get('name') is not None:
            changes['name'] = changes['name'].strip()
        if changes.get('code') and any((x.id != team_id and (not x.archived) and x.code and (x.code.casefold() == changes['code'].casefold()) for x in self.repository.teams())):
            raise HRConflict('Team code already exists')
        if changes.get('managerId') is not None:
            manager = self._employee(changes['managerId'])
            if manager.departmentId != old.departmentId:
                raise HRRuleError("Team leader must belong to the team's department")
        updated = old.model_copy(update=changes | {'updatedAt': utc_now()})
        self.repository.save_team(updated)
        return updated

    def archive_team(self, team_id):
        old = self.get_team(team_id)
        if old.employeeIds:
            raise HRConflict('Remove team members before archiving the team')
        row = old.model_copy(update={'archived': True, 'status': 'Inactive', 'updatedAt': utc_now()})
        self.repository.save_team(row)
        return row

    def department_teams(self, department_id):
        self._department(department_id)
        return [x for x in self.repository.teams() if x.departmentId == department_id and (not x.archived)]

    def team_employees(self, team_id):
        team = self.get_team(team_id)
        return [self._employee(x) for x in team.employeeIds if self.repository.get_employee(x) and (not self.repository.get_employee(x).archived)]

    def assign_team_employees(self, team_id, employee_ids):
        team = self.get_team(team_id)
        if team.status != 'Active':
            raise HRRuleError('Cannot assign employees to an inactive team')
        for employee_id in employee_ids:
            employee = self._employee(employee_id)
            if employee.departmentId != team.departmentId:
                raise HRRuleError("Team members must belong to the team's department")
            if any((other.id != team_id and (not other.archived) and (other.departmentId == team.departmentId) and (employee_id in other.employeeIds) for other in self.repository.teams())):
                raise HRConflict('An employee can belong to only one team per department')
        updated = team.model_copy(update={'employeeIds': list(dict.fromkeys(team.employeeIds + employee_ids)), 'updatedAt': utc_now()})
        self.repository.save_team(updated)
        return self.team_employees(team_id)

    def remove_team_employee(self, team_id, employee_id):
        team = self.get_team(team_id)
        if employee_id not in team.employeeIds:
            raise HRNotFound('Employee is not assigned to this team')
        self.repository.save_team(team.model_copy(update={'employeeIds': [x for x in team.employeeIds if x != employee_id], 'updatedAt': utc_now()}))
        return True
