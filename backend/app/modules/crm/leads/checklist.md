# CRM Leads Checklist

**API prefix:** `/api/v1`  
**Storage:** tenant-keyed in-memory repository; records reset when the server process restarts.  
**Legend:** Implemented = present in source. Pending = requires owner-module integration or a defined business contract. Tests are marked only when actually run.

## Lead lifecycle

- [x] Create, read, update, assign, archive, search, filter, sort, paginate, import/export, notes, and local history.
- [x] Lead stage values used by the workflow: New, Contacted, Qualified, Not Qualified, Nurture, and Converted.
- [x] Capture not-qualified reason and move the lead into the dedicated Nurture list without deleting it or creating an Opportunity.
- [x] Nurture fields: interested product/service, not-qualified reason, free-form category, follow-up date, assigned salesperson, last contacted timestamp, next follow-up activity, lead score, qualification outcome, and requalification status.
- [x] Filter Nurture records by search, category, assignee, and requalification status; sort and paginate the list.
- [x] Requalification action updates last-contacted time and history; a still-unqualified lead remains in Nurture and must receive another follow-up date.
- [x] Qualified requalification returns the Lead to Qualified and clears its active follow-up date/activity.
- [x] Block moving a Qualified/Converted/closed lead to Nurture. Block changing a Nurture lead to Qualified through generic status/edit routes; use requalification.
- [x] Lead conversion endpoint rejects stages other than Qualified.
- [x] Export includes Nurture information.
- [ ] Enforce a complete transition graph for every Lead status; legacy status endpoints still accept flexible status text for compatibility.
- [ ] Structured call/email activity history and actual reminder delivery. Lead notes and the standalone Follow-ups module exist, but they are not linked to a Lead UUID or automatically scheduled by the Nurture action.
- [ ] Actual Lead-to-Account/Contact conversion and Opportunity creation; `/convert` remains unavailable after the Qualified-stage check until Accounts/Contacts integration contracts are connected.
- [ ] Validate assigned salesperson against HR employees and apply centralized authorization/DRBAC.

## Nurture API

- [x] `GET /api/v1/leads/nurture` ? dedicated Nurture list.
- [x] `POST /api/v1/leads/{leadId}/nurture` ? require not-qualified reason and follow-up date; record outcome/history.
- [x] `POST /api/v1/leads/{leadId}/requalify` ? record Qualified or Still Not Qualified outcome.
- [x] New timestamps require an offset and are normalized to UTC.
- [x] Added Nurture and requalification requests with Postman test scripts to `postman/Pixtron-All-Modules-Local.postman_collection.json`.

## Verification

- [ ] Pytest unit and API tests for Nurture transitions, filters, conversion guard, timestamps, and tenant isolation. Tests were not run for this update.
- [ ] Postman Nurture workflow run against the local API. The collection JSON was updated but the requests were not run here.
