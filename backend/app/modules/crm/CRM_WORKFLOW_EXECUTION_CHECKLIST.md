# CRM Module — Workflow, Execution Guide, and Readiness Checklist

This guide describes the CRM behavior currently present in this backend. It distinguishes implemented local behavior from functions that are only planned or are blocked by an integration contract. CRM here contains Leads, Contacts, Accounts, Opportunities, Follow-ups, and the Customer 360 package. Sales is a separate peer module.

## 1. Structure and request execution

```text
HTTP request
  → /api/v1 router
  → CRM feature router
  → Pydantic request/response schema
  → feature service (rules, search, state changes)
  → replaceable in-memory repository
  → standardized APIResponse or HTTP error
```

Feature code is split into `leads/`, `contacts/`, `accounts/`, `opportunities/`, `followups/`, and `customer_360/`. IDs are UUIDs and timestamps are UTC. Lead, contact, account, opportunity, and follow-up repositories are selected using the tenant ID from the trusted `AuthenticatedContext`; callers do not choose a tenant in request bodies. The repositories are process-local: data is lost when the process restarts and is not shared between workers.

The common Auth context supplies tenant and user identity. The current feature routers do not enforce the final DRBAC permission catalog, permission scopes, subscription entitlements, or centralized Audit service. Per-record histories in CRM are local domain history and are not a substitute for the central audit service.

## 2. Lead lifecycle

### User and API sequence

1. The UI opens the lead list and calls `GET /api/v1/leads` with optional search/status/source/assignee filters, sorting, and pagination.
2. Create a Lead using `POST /api/v1/leads`. The service assigns a UUID, UTC timestamps, and a display `leadCode`, stores the record, and records local history.
3. Sales works the Lead through New and Contacted. Calls/emails can currently be retained as notes; structured lead communication activities are not implemented.
4. If evaluation finds the Lead not qualified, call `POST /api/v1/leads/{leadId}/nurture` with a required reason and follow-up timestamp. The Lead is retained with status Nurture; no Account, Contact, or Opportunity is created.
5. The Nurture work queue is `GET /api/v1/leads/nurture`. It supports search, category, assigned salesperson, requalification status, sorting, and pagination. Nurture data includes product/service interest, reason, category, follow-up date/activity, owner, last-contacted timestamp, lead score, and requalification state.
6. After follow-up, `POST /api/v1/leads/{leadId}/requalify` records either Qualified or Still Not Qualified. A still-unqualified Lead remains in Nurture and requires a new follow-up date; a qualified Lead returns to Qualified.
7. `POST /api/v1/leads/{leadId}/convert` rejects non-Qualified leads with 409. A Qualified Lead still returns 501 until Accounts/Contacts conversion contracts are integrated.
8. CRUD, assignment, notes/history, CSV import/export, and summary endpoints remain available.

### Lead code behavior

The UUID remains the stable API identifier. The separate `leadCode` uses a UTC daily sequence and the format `L/MM-DDD-YYYY/NNNN`; `DDD` is the Julian day. For New, the prefix is `L`; for Contacted, `L/C`; for Qualified, `L/C/Q`. Other stages currently retain the existing code prefix.

The Nurture action and requalification are explicit Lead service operations. The legacy generic status endpoint remains flexible for compatibility; this is not a fully enforced transition graph. Nurture records cannot be generically moved to Qualified, because that would bypass requalification history.

### Lead endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/leads` | Search, filter, sort, paginate |
| GET | `/api/v1/leads/nurture` | Nurture work queue and filters |
| GET | `/api/v1/leads/summary` | Count active Leads by status |
| GET | `/api/v1/leads/export` | Export matching Leads including Nurture fields |
| POST | `/api/v1/leads/import` | Import CSV Leads |
| POST | `/api/v1/leads` | Create Lead |
| GET / PATCH / DELETE | `/api/v1/leads/{leadId}` | Read, update, archive one Lead |
| PATCH | `/api/v1/leads/{leadId}/assign` | Change assignee text |
| PATCH | `/api/v1/leads/{leadId}/status` | Update status; Nurture guard applies |
| POST | `/api/v1/leads/{leadId}/nurture` | Record not-qualified result and move to Nurture |
| POST | `/api/v1/leads/{leadId}/requalify` | Record qualified/still-not-qualified outcome |
| POST | `/api/v1/leads/{leadId}/convert` | Qualified-only conversion placeholder; currently 501 for Qualified |
| POST / GET | `/api/v1/leads/{leadId}/notes` | Add/list notes |
| GET | `/api/v1/leads/{leadId}/history` | Read local action history |
| DELETE | `/api/v1/leads/{leadId}/notes/{noteId}` | Remove note |
| DELETE | `/api/v1/leads` | Bulk archive by UUID list |

## 3. Contacts and Accounts

### Contact execution flow

Create a Contact with `POST /api/v1/contacts`, optionally attaching an Account UUID, email records, primary/other address, assignment, lead source, and notes. Email entries have primary/opt-out/invalid flags; the schema allows no more than one primary email and validates basic email shape. `copyPrimaryAddress` copies the primary address into the other address on creation. The service stores the contact and local history. Users can list/search/filter, update, archive, import/export CSV, add notes, view history, and log Call, Email, Meeting, or WhatsApp communications.

The Account UUID is stored as a reference, but Contact creation does not call Account or validate that the Account exists. Communication logging records an entry; it does not send email, make calls, or send WhatsApp messages.

### Account execution flow

Create an Account with `POST /api/v1/accounts`, then search, update, change account type, archive, add notes, and retrieve history. Account types are enumerated in the schema. Account/Contact association endpoints store and return Contact UUID links. They do not invoke Contact storage to validate each linked UUID, and the account list itself is separate from contact list data.

### Contact and Account endpoints

Both modules support `GET` list, `POST` create, `GET/PATCH/DELETE /{id}`, CSV `POST /import`, CSV `GET /export`, and bulk `DELETE` by UUID list.

Additional Account endpoints:

- `PATCH /api/v1/accounts/{accountId}/type`
- `GET/POST /api/v1/accounts/{accountId}/contacts`
- `DELETE /api/v1/accounts/{accountId}/contacts/{contactId}`
- `GET /api/v1/accounts/{accountId}/history`
- `POST /api/v1/accounts/{accountId}/notes`

Additional Contact endpoints:

- `GET/POST /api/v1/contacts/{contactId}/communications`
- `GET/POST /api/v1/contacts/{contactId}/notes`
- `GET /api/v1/contacts/{contactId}/history`

## 4. Opportunities

Opportunity records have a name, account name, currency, amount, close date, stage, type/source/campaign, assignee, description, UUID, timestamps, and local history. The stage values are `Prospect`, `Qualified`, `Proposal`, `Negotiation`, `Closed Won`, and `Closed Lost`. Users can list/search/filter/sort/page, create, retrieve, replace/update, update stage, import/export CSV, and bulk delete.

The stage endpoint accepts any enumerated stage directly. It does not enforce a prescribed transition sequence or automatically create an Opportunity from a converted Lead. `GET /api/v1/opportunities/summary` returns **501** because probability weights and the “won this year” definition are not defined. Account relationship is represented by `accountName`, not an Account UUID contract.

## 5. Follow-ups

Follow-up records have customer/company names, title, type, date/time, assignee text, reminder text, and description. The statuses are `Pending`, `Completed`, and `Cancelled`. A user creates, updates, assigns, reschedules, completes, or cancels a follow-up. List filters include tab (`All`, `Today`, `Upcoming`, `Overdue`, `Completed`), search, type, status, assignee, reminder, date range, sorting, and pagination. Today/overdue calculations use UTC date because a tenant timezone rule is not defined.

Routes include `GET /api/v1/follow-ups`, `/summary`, `/reminders`, `/overdue`; `POST /api/v1/follow-ups`; `GET/PATCH/DELETE /api/v1/follow-ups/{id}`; `PATCH /{id}/assign`, `/reschedule`, `/complete`; and bulk `DELETE /api/v1/follow-ups`.

`/reminders` returns pending records with reminder values. It is not a notification scheduler and does not deliver reminders. Assignment is free text, not an HR employee lookup. A follow-up stores customer/company names rather than validated Lead/Contact/Account UUID links.

## 6. Account 360

The account detail UI loads `GET /api/v1/accounts/{accountId}/360` after the user selects an Account. The response combines the selected Account profile, linked and AccountId-referenced Contacts, Contact communications, Account notes/history, Opportunity history, and Sales quotations, orders, and invoices. It returns counts and a recent activity timeline for the overview cards and tab panels.

The aggregation uses the tenant-scoped repositories and their repository contracts; it does not open another module's database or storage directly. Contact association includes both explicit Account contact links and `Contact.accountId`. Opportunities currently only store `accountName`, so they are matched case-insensitively by name and can be ambiguous when duplicate Account names exist. Sales quotations/orders/invoices use their Account UUID references.

Documents, Finance payments, Projects, and Support tickets are returned as unavailable integration sections; their modules/contracts are absent in this workspace. The endpoint returns an empty Documents list and explicit integration states rather than fabricated data. Follow-ups also lack an Account UUID relationship and are not merged into the account timeline.

## 7. CRM readiness checklist

- [x] Lead/contact/account/opportunity/follow-up CRUD and tenant-keyed in-memory repositories.
- [x] CRM list search/filter/sort/pagination features on those list routes.
- [x] Lead notes/history, contact notes/history/communications, account notes/history, and opportunity/follow-up history.
- [x] CSV import/export where exposed above; basic schema validation and standardized API envelopes.
- [x] UUID IDs and UTC timestamps; lead display code sequence/prefix behavior for New/Contacted/Qualified.
- [x] Explicit Lead Nurture move, Nurture list/filter, and requalification outcome handling.
- [ ] Complete enforced lead status graph, qualification/scoring rules, duplicate detection, and full conversion transaction.
- [ ] Account/Contact cross-reference validation and atomic lead conversion contract; Qualified conversion is gated but still returns 501 pending this contract.
- [ ] Opportunity-to-CRM Account/Lead foreign-key integration and defined KPI rules for summary.
- [x] Account 360 aggregate route for CRM and Sales data available through tenant repositories.
- [ ] Documents, payments, Projects, tickets, and Account-linked Follow-ups integration contracts and data.
- [ ] HR employee lookup for assignees, Lead-linked records in the Follow-ups service, scheduled notification delivery, and reminder worker.
- [ ] Communication provider delivery for email/WhatsApp; current endpoint only records history.
- [ ] Common DRBAC operation permissions/scopes, subscription access checks, and central Audit events.
- [ ] Durable storage, restart persistence, distributed locking/idempotency, and production backup/retention policy.
- [ ] Contract tests across CRM, Sales, HR, Notifications, Documents, Projects, Finance, and Service.

## 8. Recommended CRM execution order

1. Confirm status dictionaries, lead qualification/duplicate rules, account/contact ownership, and allowed conversion behavior.
2. Wire the common Auth tenant/user context and DRBAC scopes to each CRM operation; keep the existing Auth implementation authoritative.
3. Define and implement Account/Contact reference validation before enabling lead conversion.
4. Add CRM identifiers to Opportunities and Follow-ups through explicit contracts rather than display-name-only links.
5. Build Customer 360 only after Sales, Finance, Projects, Service, Documents, and communication read interfaces are agreed.
6. Add notification delivery, central audit, subscription checks, and durable storage through existing shared services.
7. Run CRM unit/API tests and then contract tests with owner modules; this documentation task did not execute tests.

## Source map

- Lead rules/routes: `leads/schemas.py`, `leads/service.py`, `leads/router.py`
- Contacts: `contacts/schemas.py`, `contacts/service.py`, `contacts/router.py`
- Accounts: `accounts/schemas.py`, `accounts/service.py`, `accounts/router.py`
- Opportunities: `opportunities/schemas.py`, `opportunities/service.py`, `opportunities/router.py`
- Follow-ups: `followups/schemas.py`, `followups/service.py`, `followups/router.py`
- Customer 360 router: `customer_360/router.py`
