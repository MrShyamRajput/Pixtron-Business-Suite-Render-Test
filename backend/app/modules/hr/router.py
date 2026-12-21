from fastapi import APIRouter

from app.modules.hr.departments.router import router as organization_router
from app.modules.hr.employees.router import router as employee_router
from app.modules.hr.mailbox_router import router as mailbox_router
from app.modules.hr.attendance.router import router as attendance_router
from app.modules.hr.leave.router import router as leave_router
from app.modules.hr.payroll.router import router as payroll_router


router = APIRouter()
router.include_router(employee_router)
router.include_router(organization_router)
router.include_router(mailbox_router)
router.include_router(attendance_router)
router.include_router(leave_router)
router.include_router(payroll_router)
