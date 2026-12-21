from app.modules.crm.common import get_authenticated_context, CRMAuditRoute
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.modules.crm.common import APIResponse
from app.modules.crm.accounts.repository import AccountRepository
from app.modules.crm.accounts.router import get_account_repository
from app.modules.crm.accounts.service import AccountNotFound
from app.modules.crm.contacts.repository import ContactRepository
from app.modules.crm.contacts.router import get_contact_repository
from app.modules.crm.customer_360.schemas import Account360Response
from app.modules.crm.customer_360.service import Customer360Service
from app.modules.crm.followups.repository import FollowUpRepository
from app.modules.crm.followups.router import get_follow_up_repository
from app.modules.crm.opportunities.repository import OpportunityRepository
from app.modules.crm.opportunities.router import get_opportunity_repository
from app.modules.crm.sales_compat import SalesReadRepository, get_sales_read_repository

router = APIRouter(prefix="/accounts", tags=["customer-360"], dependencies=[Depends(get_authenticated_context)], route_class=CRMAuditRoute)


def get_customer_360_service(
    accounts: Annotated[AccountRepository, Depends(get_account_repository)],
    contacts: Annotated[ContactRepository, Depends(get_contact_repository)],
    opportunities: Annotated[OpportunityRepository, Depends(get_opportunity_repository)],
    sales: Annotated[SalesReadRepository, Depends(get_sales_read_repository)],
    follow_ups: Annotated[FollowUpRepository, Depends(get_follow_up_repository)],
) -> Customer360Service:
    return Customer360Service(accounts, contacts, opportunities, sales, follow_ups)


Customer360ServiceDep = Annotated[Customer360Service, Depends(get_customer_360_service)]


@router.get("/{account_id}/360", response_model=APIResponse[Account360Response])
def get_account_360(account_id: UUID, service: Customer360ServiceDep) -> APIResponse[Account360Response]:
    try:
        return APIResponse(data=service.account_view(account_id))
    except AccountNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

