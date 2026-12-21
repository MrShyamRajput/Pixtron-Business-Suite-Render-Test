from datetime import date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field

from app.modules.hr.common import utc_now


class SalaryComponent(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    kind: str = Field(pattern="^(earning|deduction)$")
    amount: Decimal = Field(ge=0, max_digits=14, decimal_places=2)


class SalaryStructureCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    employeeId: UUID
    currency: str = Field(min_length=3, max_length=3)
    effectiveFrom: date
    components: list[SalaryComponent] = Field(min_length=1)


class SalaryStructureRecord(SalaryStructureCreate):
    id: UUID = Field(default_factory=uuid4)
    effectiveTo: date | None = None
    active: bool = True
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)


class PayrollRunRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    periodYear: int = Field(ge=2000, le=9999)
    periodMonth: int = Field(ge=1, le=12)
    employeeIds: list[UUID] | None = None
    idempotencyKey: str | None = Field(default=None, max_length=120)


class PayrollLine(BaseModel):
    employeeId: UUID
    employeeName: str
    salaryStructureId: UUID
    currency: str
    earnings: list[SalaryComponent]
    deductions: list[SalaryComponent]
    grossPay: Decimal
    totalDeductions: Decimal
    netPay: Decimal


class PayrollRecord(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    periodYear: int
    periodMonth: int
    status: str = "Calculated"
    lines: list[PayrollLine]
    totalGrossPay: Decimal
    totalDeductions: Decimal
    totalNetPay: Decimal
    approvedBy: UUID | None = None
    approvedAt: datetime | None = None
    createdBy: UUID | None = None
    submittedBy: UUID | None = None
    paymentStatus: str = "Pending"
    paymentDate: datetime | None = None
    paymentMethod: str | None = None
    paymentReference: str | None = None
    rejectionReason: str | None = None
    idempotencyKey: str | None = None
    createdAt: datetime = Field(default_factory=utc_now)
    updatedAt: datetime = Field(default_factory=utc_now)


class PayrollRejection(BaseModel):
    reason: str = Field(min_length=1, max_length=1000)
