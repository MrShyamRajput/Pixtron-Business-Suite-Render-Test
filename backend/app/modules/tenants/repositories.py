from collections.abc import Callable
from threading import RLock
from typing import Protocol
from uuid import UUID

from app.modules.tenants.models import Company


class CompanyRepository(Protocol):
    def get(self, company_id: UUID) -> Company | None: ...
    def list(self) -> list[Company]: ...
    def register(self, company: Company, create_admin: Callable[[], object]) -> Company: ...
    def update(self, company_id: UUID, change: Callable[[Company], Company]) -> Company: ...


class InMemoryCompanyRepository:
    def __init__(self):
        self._companies: dict[UUID, Company] = {}
        self._lock = RLock()

    def get(self, company_id: UUID) -> Company | None:
        with self._lock:
            return self._companies.get(company_id)

    def list(self) -> list[Company]:
        with self._lock:
            return list(self._companies.values())

    def register(self, company: Company, create_admin: Callable[[], object]) -> Company:
        with self._lock:
            if company.id in self._companies:
                raise ValueError("Company already exists")
            self._companies[company.id] = company
            try:
                create_admin()
            except BaseException:
                del self._companies[company.id]
                raise
            return company

    def update(self, company_id: UUID, change: Callable[[Company], Company]) -> Company:
        with self._lock:
            company = self._companies.get(company_id)
            if company is None:
                raise LookupError("Company not found")
            updated = change(company)
            self._companies[company_id] = updated
            return updated
