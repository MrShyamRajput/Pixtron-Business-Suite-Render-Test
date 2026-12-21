"""API composition for CRM-owned features, separate from HR."""

from fastapi import APIRouter

from app.modules.crm.accounts.router import router as accounts_router
from app.modules.crm.contacts.router import router as contacts_router
from app.modules.crm.customer_360.router import router as customer_360_router
from app.modules.crm.followups.router import router as follow_ups_router
from app.modules.crm.leads.router import router as leads_router
from app.modules.crm.opportunities.router import router as opportunities_router

router = APIRouter()
router.include_router(leads_router)
router.include_router(contacts_router)
router.include_router(accounts_router)
router.include_router(opportunities_router)
router.include_router(follow_ups_router)
router.include_router(customer_360_router)
