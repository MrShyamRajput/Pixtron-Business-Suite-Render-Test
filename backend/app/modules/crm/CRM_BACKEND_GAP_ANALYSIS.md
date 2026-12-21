# CRM UI to Backend Gap Analysis

**Purpose:** Track CRM UI-to-backend coverage and the supporting capabilities added in this implementation pass. The business workflow is unchanged; additions make existing screens easier to search, associate, and display.

## Status legend

- **Present**: backend route/schema/service support exists.
- **Partial**: some support exists, but the UI requirement is not fully represented or linked.
- **Missing**: no matching implementation was found in the inspected CRM backend.
- **Integration pending**: requires an owner-module contract or shared platform service.

## Executive summary

This pass adds Lead follow-up-date filtering and a structured Lead activity timeline; editable/deletable Contact communications; multi-email Accounts with a backward-compatible primary `email`; synchronized Account↔Contact linking when initiated from the Account; Opportunity `accountId` with owner/type/source/close-date filters; and typed Follow-up links with timezone-aware `reminderAt`. The Account 360 view now matches Opportunities by UUID when available and falls back to account name only for legacy records.

The Lead qualification/Nurture/conversion guard and Opportunity stage sequence are unchanged. Documents, HR employee validation, notification delivery, conversion, and undefined Opportunity KPI policy still require owner contracts or approved business rules. These additions use existing tenant-scoped in-memory repositories.

## Added API contract details

| Module | Added/extended behavior |
|---|---|
| Leads | `GET /api/v1/leads?followUpFrom=YYYY-MM-DD&followUpTo=YYYY-MM-DD`; range order is validated. `GET/POST /api/v1/leads/{lead_id}/activities` records and lists activity details (`type`, `subject`, `description`, UTC `occurredAt`, employee display text). |
| Contacts | `PATCH/DELETE /api/v1/contacts/{contact_id}/communications/{communication_id}` edits or removes an entry; local history records each action. Empty patches and blank subject/status values are rejected. |
| Accounts | `emails[]` and primary designation were added. The existing scalar `email` remains a compatibility field mirroring the primary. Account-side contact linking/unlinking updates the Contact's `accountId`. |
| Opportunities | Optional `accountId` is validated against the same tenant's Accounts; the account display name is taken from that Account. List/export accept `accountId`, `assignedTo`, `type`, `leadSource`, `campaign`, `closeDateFrom`, and `closeDateTo`. New clients may send accountId without accountName; legacy name-only requests remain supported. |
| Follow-ups | Optional `relatedRecordType` (`Lead`, `Contact`, `Account`) and `relatedRecordId` must be supplied together. `reminderAt` accepts a timezone-aware timestamp and is normalized to UTC. List accepts the related-record filters. |

These are additive API changes. Existing clients may continue sending legacy `accountName`-only Opportunities, single `email` Accounts, and Follow-ups without a related record or concrete reminder timestamp.

## Common requirements

| UI requirement | Status | Backend observation | Capability to add
|---|---|---|
| UUID identifiers, ISO timestamps, standard response envelope | Present | Current APIs return UUID-based records, UTC timestamps, and `APIResponse`. | No immediate change.
| Search/filter/sort/pagination | Partial | Each list implements a different subset; Lead and Opportunity filters were extended in this pass. | Align any remaining filters with the actual screen fields.
| Configurable visible columns | Missing | No selected-column/list-preference API or saved user preferences were found. | Add user-scoped column preference read/update only if the UI needs preferences persisted across sessions.
| Field-level validation errors | Present/Partial | Shared validation returns a predictable `errors` object, but shape differs from the UI example and validation detail is not uniformly field-keyed for domain errors. | Agree one error contract and keep existing callers compatible during any transition.
| Actor/audit history | Partial | CRM modules keep local history entries; they are not the centralized audit service. Some read-only history is exposed. | Connect centralized audit when its integration contract is available; preserve local workflow history where useful.
| Tenant separation | Present for local development | CRM repositories are selected from authenticated tenant context and use process-local memory. | Preserve this boundary when persistence and shared authorization are integrated.
| Employee/customer selectors from APIs | Partial | Owner fields are mostly strings; there is no common CRM lookup endpoint contract for every selector. | Use HR/CRM source endpoints and return IDs plus display labels. Do not hard-code selector arrays.
| Durable persistence | Not part of current storage | CRM repositories are in-memory and restart-local. | Plan repository adapter integration separately; do not alter business workflow as part of the UI gap work.

## Leads

### Present

- Create/read/update/archive, CSV import/export, summary, notes and Lead history.
- List search across names, company, phone, email, source/status descriptions, assignee and other Lead text; filters for status, source and assignee; sorting and pagination.
- Status change and assignment operations.
- Nurture queue, Nurture details and requalification endpoints.
- Qualified-only conversion guard.
- Structured Lead activities at `GET/POST /api/v1/leads/{lead_id}/activities`.
- `followUpFrom` and `followUpTo` date filters on Lead list and CSV export.

### Gaps to close

| Capability | Status | What the UI needs
|---|---|---
| Filter by follow-up date/range | Present | `followUpFrom` / `followUpTo` filter Lead list and export; timestamps are compared as UTC dates.
| Persisted visible-column selection | Missing | Add saved list preferences only if the UI expects column choices to persist per user.
| Structured activity timeline for Lead calls/emails/meetings/WhatsApp | Present | Create/list activity records with type, subject, description, UTC occurrence timestamp, employee display value, and local history. Employee display remains text pending HR integration.
| Lead-linked follow-up records | Partial | Follow-ups now accept Lead/Contact/Account references. Lead Nurture scheduling still stores `followUpAt` on the Lead and does not automatically create a second Follow-up record, avoiding duplicate scheduling without a product decision.
| Documents tab | Missing | Add document metadata/storage integration through the Documents owner API; do not store fake document rows.
| Conversion transaction | Integration pending | Qualified conversion remains a placeholder (`501`). Define account/contact match rules, copied fields, optional Opportunity behavior, idempotency, rollback, and response IDs with the Accounts/Contacts/Opportunities owners. Keep the current rule that an unqualified/Nurture Lead cannot convert.
| HR-backed assignee | Integration pending | Replace/augment display-name assignment with employee UUID and label validation through HR.
| Status and source option configuration | Partial | Status values are flexible text; source is text. Decide where configurable values are administered and expose lookup/configuration endpoints without changing the current workflow.

## Contacts

### Present

- Create/read/update/archive, CSV import/export, list search, filters for country/account/department and created/updated date, sorting and pagination.
- Multiple email entries with primary/opt-out/invalid flags; addresses, notes and local history.
- Log and list communications (Call, Email, Meeting, WhatsApp).

### Gaps to close

| Capability | Status | What the UI needs
|---|---|---|
| Edit/delete a communication entry | Present | `PATCH/DELETE /api/v1/contacts/{contact_id}/communications/{communication_id}`; local Contact history records edits/deletions.
| Account association consistency | Partial | Account-side link/unlink validates Contact existence and synchronizes `Contact.accountId`, removing prior Account-side links. Direct Contact create/update with an `accountId` is not yet synchronized with Account link records.
| Account selector labels | Partial | Use account UUID plus display name; current request contract should keep the stable ID and avoid name-only relationships.
| Documents tab | Missing | Integrate document listing/upload/download via Documents service.
| User/employee references | Integration pending | Communication employee and assignee are display strings; use HR-backed references and labels.
| Follow-up linkage | Present (typed reference) | Follow-ups can reference Lead, Contact, or Account. Automatic display on each Contact 360 and label hydration remain pending.
| Configurable list columns | Missing | Same common preference capability, if required by UI.

## Accounts

### Present

- CRUD/archive, CSV import/export, list search by account details, filters for type/industry/country, sorting and pagination.
- Account type update, contact UUID link/unlink, account notes and business history.
- `GET /api/v1/accounts/{accountId}/360` aggregates Account, associated Contacts, contact communications, typed Account Follow-ups, Account notes/history, Opportunity history, and Sales quotations/orders/invoices. It reports Documents/Finance/Projects/Support integrations as not connected.

### Gaps to close

| Capability | Status | What the UI needs
|---|---|---|
| Multiple account email values | Present | `emails[]` supports multiple entries and one primary. Legacy scalar `email` remains and mirrors the primary address; legacy create/update is retained.
| Persist billing/shipping copy behavior | Partial | Address objects are present; the UI should send copied billing address values in `shippingAddress` when Copy from Billing is selected.
| Canonical contact association | Partial | Account link/unlink operations validate tenant-local Contact UUIDs and synchronize both sides. Direct Contact-side association mutation still needs the same contract.
| Business history capture | Partial | Account history records system actions; a user-entered business-history entry with date/time, description, employee is not a distinct resource. Add only if this is an editable UI feature.
| Documents tab | Integration pending | Documents module is not available in this workspace; connect its list/upload/download contract.
| Quotation details | Present/Partial | Account 360 includes Sales quotations filtered by Account UUID. Ensure quote records are created with that accountId and expose the summary shape the UI renders.
| Account 360 relationship accuracy | Present for new linked records | Opportunities may carry `accountId`; it is validated against tenant Accounts and Account 360 matches by UUID. Legacy opportunities without `accountId` still use account-name fallback.
| Follow-ups | Present for typed links | Account 360 returns Follow-ups whose `relatedRecordType`/`relatedRecordId` point to this Account. Existing unlinked follow-ups are not guessed from names.
| Payments/projects/tickets | Integration pending | Account 360 marks these owner modules unavailable; connect their APIs and typed Account references when contracts exist.

## Opportunities

### Present

- Create/read/update/delete, CSV import/export, stage changes, local history, stage filter, search, sort and pagination.
- Stages include Prospect, Qualified, Proposal, Negotiation, Closed Won, and Closed Lost.

### Gaps to close

| Capability | Status | What the UI needs
|---|---|---|
| Account relationship by ID | Partial | Optional `accountId` is validated through Accounts and `accountName` is refreshed from that record. It remains optional for compatibility with existing clients/imports.
| Stage-specific filter | Present | Confirm frontend query uses the existing `stage` parameter.
| Filters for owner/type/source/campaign/date | Present | Added owner, type, lead-source, campaign, account UUID, and close-date range filters.
| Opportunity detail expansion/related records | Partial | Add read summaries/links for Account, Lead origin, and quotation where UI requires them.
| Summary KPIs | Missing by business-rule definition | Summary currently returns 501 because probability weights and "won this year" rules are undefined. Define those rules before implementing KPI calculations; do not invent percentages.
| Import row-level outcome | Partial | Current CSV import validates records but the UI handoff calls for row-level errors and safe partial-success policy. Agree import transaction behavior and return row results.
| Visible-column preference | Missing | Add only if persistent user preference is required.

## Follow-ups

### Present

- Create/read/update, assign, reschedule, complete, cancel, bulk cancel; list tabs All/Today/Upcoming/Overdue/Completed; search, type/status/assignee/reminder/date filters, sorting and pagination.
- Reminder and overdue query endpoints.

### Gaps to close

| Capability | Status | What the UI needs
|---|---|---|
| Typed related record | Present (reference fields) | `relatedRecordType` + `relatedRecordId` support Lead, Contact, or Account and can be filtered in list API. IDs are references only; label hydration/existence validation and automatic inclusion in each 360 view require shared CRM lookup wiring.
| Assigned employee UUID | Integration pending | Current owner is free-text; validate and return HR employee ID/label.
| Reminder timestamp/timezone | Present (storage only) | Optional timezone-aware `reminderAt` is stored and normalized to UTC; delivery still requires notification/scheduler integration.
| Notification delivery | Integration pending | Reminder list is not a scheduler or delivery mechanism. Connect the existing notification/background scheduler contract.
| Communication type options | Partial | Current type is arbitrary string; UI has a defined set. Validate the agreed UI choices or use configured options.
| Reschedule action audit | Present/Partial | Local history exists; ensure the UI exposes it and central audit is connected during platform integration.
| Follow-up link in Nurture | Missing | Nurture stores date/activity on Lead but does not create/link a Follow-up resource. Add a Lead relation while retaining the current Nurture status flow.

## Related records, documents, and history

- **Notes:** Lead/Contact/Account note APIs exist, but top-level description and separately authored note records should remain distinct. Contact note list exists; account/lead note list exists.
- **Documents:** No Documents module is present in this workspace. Add parent entity/type/UUID reference and file metadata through the owner service once its contract is available. Do not implement storage separately in CRM.
- **Communications:** Contact communication create/list/update/delete and Lead activity create/list are present. Sending messages is a separate provider integration.
- **History:** Per-module history is local domain history, not a replacement for central audit. Ensure association, stage/status, conversion, follow-up and import operations produce the required history events.
- **Import/export:** CSV import/export is present for Leads, Contacts, Accounts, Opportunities. Confirm the field map and define row-level error/partial success behavior against the UI.

## Remaining implementation and integration work

1. Synchronize Account association when Contact create/update directly sets `accountId`.
2. Decide whether the UI needs saved backend column preferences; otherwise keep that behavior in frontend state.
3. Connect HR employee UUID/labels, Documents, notifications, and centralized audit through their owner contracts.
4. Implement Qualified Lead conversion only after Account/Contact match rules, optional Opportunity creation, idempotency, rollback, and response IDs are agreed.
5. Define Opportunity probability weights and the date basis for `wonThisYear` before replacing the current documented `501`.
6. Agree CSV partial-success/row-error behavior and remaining Opportunity campaign filters if needed by the UI.
7. Hydrate typed Follow-up references into names/labels in CRM detail and 360 screens; do not send notifications from the current reminder query.

## Workflow and boundaries preserved

- Lead stage/qualification/Nurture workflow.
- Opportunity stage sequence.
- Account and Contact ownership boundaries.
- Auth, tenant, DRBAC, audit, subscription, database, or other module implementations.

## Inspection scope

Compared the supplied CRM UI requirements with `app/modules/crm/{leads,contacts,accounts,opportunities,followups,customer_360}` and Sales quotation/order/invoice contracts used by Account 360. The backend additions are local to CRM and the Postman collection generator/collection. No external module services were added or modified. Automated tests were not run for this implementation pass.
