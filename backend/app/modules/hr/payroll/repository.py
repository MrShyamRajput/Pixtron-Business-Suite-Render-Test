from uuid import UUID

from app.modules.hr.payroll.schemas import PayrollRecord, SalaryStructureRecord


class InMemoryPayrollRepository:
    def __init__(self):
        self._structures: dict[UUID, SalaryStructureRecord] = {}
        self._runs: dict[UUID, PayrollRecord] = {}
        self._keys: dict[str, tuple[UUID, str]] = {}

    def structures(self):
        return [row.model_copy(deep=True) for row in self._structures.values()]

    def get_structure(self, structure_id):
        row = self._structures.get(structure_id)
        return row.model_copy(deep=True) if row else None

    def save_structure(self, row):
        self._structures[row.id] = row.model_copy(deep=True)
        return row.model_copy(deep=True)

    def runs(self):
        return [row.model_copy(deep=True) for row in self._runs.values()]

    def get_run(self, run_id):
        row = self._runs.get(run_id)
        return row.model_copy(deep=True) if row else None

    def save_run(self, row):
        self._runs[row.id] = row.model_copy(deep=True)
        return row.model_copy(deep=True)

    def run_by_key(self, key):
        item = self._keys.get(key)
        return self.get_run(item[0]) if item else None

    def fingerprint_by_key(self, key):
        item = self._keys.get(key)
        return item[1] if item else None

    def set_key(self, key, run_id, fingerprint):
        self._keys[key] = (run_id, fingerprint)
