from __future__ import annotations

import re
from datetime import date
from uuid import UUID

from app.modules.crm.accounts.repository import AccountRepository
from app.modules.crm.leads.repository import LeadRepository
from app.modules.crm.opportunities.repository import OpportunityRepository
from app.modules.crm.opportunities.schemas import (
    OpportunityCreate,
    OpportunityHistoryEntry,
    OpportunityRecord,
    OpportunityStage,
    OpportunitySummary,
    OpportunityUpdate,
    utc_now,
)


class OpportunityNotFound(Exception):
    pass


class OpportunitySummaryUndefined(Exception):
    pass


class OpportunityAccountNotFound(Exception):
    pass


class OpportunityLeadNotFound(Exception):
    pass


class OpportunityLeadRuleError(Exception):
    pass


class OpportunityService:
    _stage_prefix = {
        OpportunityStage.PROSPECT: "PROS",
        OpportunityStage.QUALIFIED: "QUAL",
        OpportunityStage.PROPOSAL: "PROP",
        OpportunityStage.NEGOTIATION: "NEGO",
        OpportunityStage.CLOSED_WON: "WON",
        OpportunityStage.CLOSED_LOST: "LOST",
    }

    def __init__(self, repository: OpportunityRepository, actor_id: UUID | None = None,
                 accounts: AccountRepository | None = None,
                 leads: LeadRepository | None = None) -> None:
        self.repository = repository
        self.actor_id = actor_id
        self.accounts = accounts
        self.leads = leads

    def _validated_payload(self, data: OpportunityCreate) -> dict:
        values = data.model_dump()
        values["sourceLeadCode"] = None
        if data.sourceLeadId is not None:
            lead = self.leads.get(data.sourceLeadId) if self.leads is not None else None
            if lead is None or lead.archivedAt is not None:
                raise OpportunityLeadNotFound(f"Lead {data.sourceLeadId} was not found")
            if lead.status.casefold() != "converted":
                raise OpportunityLeadRuleError("Only a Converted lead can be linked to an Opportunity")
            values["sourceLeadCode"] = lead.leadCode
            if lead.convertedAccountId is not None:
                if data.accountId is not None and data.accountId != lead.convertedAccountId:
                    raise OpportunityLeadRuleError("Opportunity Account must match the Converted lead's Account")
                values["accountId"] = lead.convertedAccountId
        if values.get("accountId") is None and values.get("accountName") is None:
            raise OpportunityLeadRuleError("Select an Account for this Opportunity")
        if values.get("accountId") is not None:
            account = self.accounts.get(values["accountId"]) if self.accounts is not None else None
            if account is None or account.archivedAt is not None:
                raise OpportunityAccountNotFound(f"Account {values['accountId']} was not found")
            values["accountName"] = account.name
        return values

    def _require(self, opportunity_id: UUID) -> OpportunityRecord:
        opportunity = self.repository.get(opportunity_id)
        if opportunity is None:
            raise OpportunityNotFound(f"Opportunity {opportunity_id} was not found")
        return opportunity

    def _record(self, opportunity_id: UUID, action: str, details: str) -> None:
        self.repository.add_history(OpportunityHistoryEntry(opportunityId=opportunity_id,
                                                            actorId=self.actor_id,
                                                            action=action, details=details))

    @classmethod
    def _code_for_stage(cls, code: str, stage: OpportunityStage) -> str:
        match = re.fullmatch(r"OPP(?:/[A-Z]+)?/(\d{2}-\d{3}-\d{4}/\d+)", code)
        if match is None:
            raise ValueError(f"Invalid Opportunity code: {code}")
        return f"OPP/{cls._stage_prefix[stage]}/{match.group(1)}"

    def list(
        self,
        *,
        search: str | None = None,
        stage: OpportunityStage | None = None,
        account_id: UUID | None = None,
        assigned_to: str | None = None,
        opportunity_type: str | None = None,
        lead_source: str | None = None,
        campaign: str | None = None,
        close_date_from: date | None = None,
        close_date_to: date | None = None,
        sort_by: str = "createdAt",
        sort_order: str = "desc",
        page: int = 1,
        limit: int = 10,
    ) -> tuple[list[OpportunityRecord], int]:
        opportunities = self.repository.list()
        if search:
            term = search.casefold()
            opportunities = [item for item in opportunities if any(term in str(value or "").casefold() for value in (
                item.opportunityCode, item.opportunityName, item.accountName, item.accountId,
                item.sourceLeadCode, item.sourceLeadId, item.currency, item.type, item.leadSource,
                item.campaign, item.assignedTo, item.description, item.stage.value,
            ))]
        if stage:
            opportunities = [item for item in opportunities if item.stage == stage]
        if account_id:
            opportunities = [item for item in opportunities if item.accountId == account_id]
        if assigned_to:
            opportunities = [item for item in opportunities if (item.assignedTo or "").casefold()
                             == assigned_to.casefold()]
        if opportunity_type:
            opportunities = [item for item in opportunities if (item.type or "").casefold()
                             == opportunity_type.casefold()]
        if lead_source:
            opportunities = [item for item in opportunities if (item.leadSource or "").casefold()
                             == lead_source.casefold()]
        if campaign:
            opportunities = [item for item in opportunities if (item.campaign or "").casefold()
                             == campaign.casefold()]
        if close_date_from:
            opportunities = [item for item in opportunities if item.closeDate >= close_date_from]
        if close_date_to:
            opportunities = [item for item in opportunities if item.closeDate <= close_date_to]

        allowed_sort = {"opportunityName", "accountName", "accountId", "sourceLeadId", "currency", "amount", "closeDate", "stage",
                        "type", "leadSource", "campaign", "assignedTo", "createdAt", "updatedAt"}
        if sort_by not in allowed_sort:
            raise ValueError(f"Unsupported sortBy value: {sort_by}")
        opportunities.sort(key=lambda item: (getattr(item, sort_by) is not None,
                                              getattr(item, sort_by) if getattr(item, sort_by) is not None else ""),
                           reverse=sort_order == "desc")
        total = len(opportunities)
        start = (page - 1) * limit
        return opportunities[start:start + limit], total

    def get(self, opportunity_id: UUID) -> OpportunityRecord:
        return self._require(opportunity_id)

    def create(self, data: OpportunityCreate) -> OpportunityRecord:
        now = utc_now()
        sequence = self.repository.next_daily_sequence(now.strftime("%Y-%m-%d"))
        base_code = f"OPP/{now.month:02d}-{now.timetuple().tm_yday:03d}-{now.year:04d}/{sequence:04d}"
        code = self._code_for_stage(base_code, data.stage)
        opportunity = OpportunityRecord(**self._validated_payload(data), opportunityCode=code,
                                        createdAt=now, updatedAt=now)
        self.repository.add(opportunity)
        self._record(opportunity.id, "created", "Opportunity created")
        return opportunity

    def update(self, opportunity_id: UUID, data: OpportunityUpdate) -> OpportunityRecord:
        current = self._require(opportunity_id)
        updated = OpportunityRecord(**self._validated_payload(data), id=current.id,
                                    opportunityCode=self._code_for_stage(current.opportunityCode, data.stage),
                                    createdAt=current.createdAt, updatedAt=utc_now())
        self.repository.save(updated)
        self._record(opportunity_id, "updated", "Opportunity details updated")
        return updated

    def update_stage(self, opportunity_id: UUID, stage: OpportunityStage) -> OpportunityRecord:
        opportunity = self._require(opportunity_id)
        updated = opportunity.model_copy(update={"stage": stage,
                                                 "opportunityCode": self._code_for_stage(opportunity.opportunityCode, stage),
                                                 "updatedAt": utc_now()})
        self.repository.save(updated)
        if opportunity.stage != stage:
            self._record(opportunity_id, "stage_changed",
                         f"Stage changed from {opportunity.stage.value} to {stage.value}")
        return updated

    def delete_many(self, ids: list[UUID]) -> tuple[list[UUID], list[UUID]]:
        deleted, missing = [], []
        for opportunity_id in ids:
            if self.repository.delete(opportunity_id):
                deleted.append(opportunity_id)
                self._record(opportunity_id, "deleted", "Opportunity deleted")
            else:
                missing.append(opportunity_id)
        return deleted, missing

    def summary(self) -> OpportunitySummary:
        # The API names the weighted KPI fields, but the supplied contract defines
        # neither stage probabilities nor what date qualifies a deal as won this year.
        raise OpportunitySummaryUndefined("Opportunity KPI calculation rules are not defined in the API contract")
