from datetime import date
from uuid import UUID
from app.modules.hr.common import utc_now
from app.modules.hr.errors import HRConflict, HRNotFound, HRRuleError
from app.modules.hr.employees.schemas import EmployeeCreate, EmployeeRecord, EmployeeUpdate

class EmployeesService:

    def _employee(self, employee_id: UUID, *, include_archived=False) -> EmployeeRecord:
        item = self.repository.get_employee(employee_id)
        if not item or (item.archived and (not include_archived)):
            raise HRNotFound('Employee not found')
        return item

    def _validate_employee_links(self, department_id, manager_id, employee_id=None):
        if department_id is not None:
            self._department(department_id)
        if manager_id is not None:
            manager = self._employee(manager_id)
            if employee_id == manager_id:
                raise HRRuleError('An employee cannot report to themselves')
            visited = set()
            current = manager
            while current is not None:
                if current.id == employee_id:
                    raise HRRuleError('Reporting manager assignment would create a circular hierarchy')
                if current.id in visited:
                    raise HRRuleError('Existing reporting hierarchy contains a circular relationship')
                visited.add(current.id)
                current = self.repository.get_employee(current.reportingManagerId) if current.reportingManagerId is not None else None

    def list_employees(self, search=None, department_id=None, employment_status=None, page=1, limit=10, employment_type=None, designation=None, joining_from=None, joining_to=None, sort_by='lastName', sort_order='asc', visible=lambda row: True):
        if joining_from and joining_to and (joining_to < joining_from):
            raise HRRuleError('joiningTo must be on or after joiningFrom')
        rows = [x for x in self.repository.employees() if not x.archived and visible(x)]
        if search:
            term = search.casefold()
            rows = [x for x in rows if term in ' '.join((x.employeeCode, x.firstName, x.lastName, x.email, x.phone or '', x.designation or '')).casefold()]
        if department_id:
            rows = [x for x in rows if x.departmentId == department_id]
        if employment_status:
            rows = [x for x in rows if x.employmentStatus == employment_status]
        if employment_type:
            rows = [x for x in rows if (x.employmentType or '').casefold() == employment_type.casefold()]
        if designation:
            rows = [x for x in rows if (x.designation or '').casefold() == designation.casefold()]
        if joining_from:
            rows = [x for x in rows if x.joiningDate and x.joiningDate >= joining_from]
        if joining_to:
            rows = [x for x in rows if x.joiningDate and x.joiningDate <= joining_to]
        sort_key = {'lastName': lambda x: (x.lastName.casefold(), x.firstName.casefold()), 'firstName': lambda x: (x.firstName.casefold(), x.lastName.casefold()), 'employeeCode': lambda x: x.employeeCode.casefold(), 'joiningDate': lambda x: (x.joiningDate is None, x.joiningDate or date.max), 'designation': lambda x: (x.designation or '').casefold()}.get(sort_by)
        if sort_key is None:
            raise HRRuleError('Unsupported employee sort field')
        rows.sort(key=sort_key, reverse=sort_order == 'desc')
        return (rows[(page - 1) * limit:page * limit], len(rows))

    def create_employee(self, data: EmployeeCreate):
        self._validate_employee_links(data.departmentId, data.reportingManagerId)
        code = data.employeeCode.casefold()
        email = data.email.casefold()
        if any((not x.archived and (x.employeeCode.casefold() == code or x.email.casefold() == email) for x in self.repository.employees())):
            raise HRConflict('Employee code or email already exists')
        now = utc_now()
        row = EmployeeRecord(**data.model_dump(), createdAt=now, updatedAt=now)
        self.repository.save_employee(row)
        return row

    def update_employee(self, employee_id, data: EmployeeUpdate):
        old = self._employee(employee_id)
        changes = data.model_dump(exclude_unset=True)
        for field in ('employeeCode', 'firstName', 'lastName', 'email'):
            if field in changes:
                changes[field] = changes[field].strip()
        if 'email' in changes:
            changes['email'] = changes['email'].lower()
        self._validate_employee_links(changes.get('departmentId', old.departmentId), changes.get('reportingManagerId', old.reportingManagerId), employee_id)
        for other in self.repository.employees():
            if other.id != employee_id and (not other.archived):
                if changes.get('employeeCode') and other.employeeCode.casefold() == changes['employeeCode'].casefold():
                    raise HRConflict('Employee code already exists')
                if changes.get('email') and other.email.casefold() == changes['email'].casefold():
                    raise HRConflict('Email already exists')
        row = old.model_copy(update=changes | {'updatedAt': utc_now()})
        self.repository.save_employee(row)
        return row

    def archive_employee(self, employee_id):
        old = self._employee(employee_id)
        row = old.model_copy(update={'archived': True, 'updatedAt': utc_now()})
        self.repository.save_employee(row)
        return row
