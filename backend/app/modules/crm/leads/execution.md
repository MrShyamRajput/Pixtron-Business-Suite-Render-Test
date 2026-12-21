# Lead and Nurture Execution Flow

## Request path

```text
Frontend
  -> /api/v1/leads route
  -> Pydantic validation
  -> authenticated tenant/user context
  -> LeadService lifecycle rules
  -> tenant-scoped in-memory LeadRepository
  -> standard API response envelope
```

The current Lead repository is in memory. Data is isolated by the trusted tenant context and is lost when the process restarts. Lead UUID is the API identifier; `leadCode` is a display code.

## Stage flow

```text
New Lead -> Contacted -> qualification evaluation
                         | Qualified -> eligible to request conversion
                         |              -> Account/Contact conversion is pending integration
                         | Not Qualified -> Nurture section
                                            -> follow-up and requalification
                                               | Qualified -> Lead status Qualified
                                               | Still Not Qualified -> remain Nurture + next follow-up

Qualified conversion (future integrated flow): Account/Contact match or create
  -> Opportunity linked to Account and Contact
  -> Opportunity Closed Won / Closed Lost is managed in Opportunities
```

A Nurture Lead is retained as a Lead. The Nurture action does not create an Opportunity, Account, or Contact. Closed Won/Lost are Opportunity outcomes, not Lead statuses.

## 1. Create and work a Lead

1. Create a Lead using `POST /api/v1/leads`. A typical record begins at `New`; the UI can update assignment and status as sales work progresses.
2. Record calls/emails currently as Lead notes if a user needs a basic note. The Lead API does not yet provide structured call/email activity entries or delivery.
3. Update contact information and `lastContactedAt` as appropriate. Follow-up date can be stored in `followUpAt`.
4. Evaluate qualification. The status endpoint remains compatible with existing clients, while the specific Nurture and requalification actions enforce the workflow below.

## 2. Move an unqualified Lead to Nurture

Call `POST /api/v1/leads/{leadId}/nurture`. This action requires `notQualifiedReason` and a timezone-aware `followUpAt`; optional values capture interest, category, owner, last contact, next activity, and score. Categories are free-form so the company can configure its own list.

```json
{
  "notQualifiedReason": "Budget approval is expected next quarter",
  "interestedProductOrService": "Vision inspection system",
  "nurtureCategory": "Budget timing",
  "followUpAt": "2027-01-15T10:00:00+05:30",
  "assignedTo": "Aarav Sharma",
  "lastContactedAt": "2026-12-17T08:30:00+05:30",
  "nextFollowUpActivity": "Call to confirm budget approval",
  "leadScore": 42
}
```

The service updates status to `Nurture`, stores `qualificationOutcome=Not Qualified` and `requalificationStatus=Pending`, and writes local history. It never deletes or converts the Lead. Qualified, Converted, and closed-stage records cannot be moved to Nurture.

## 3. Display and filter the Nurture section

Use `GET /api/v1/leads/nurture`.The  endpoint returns the same paginated Lead response shape. It defaults to follow-up date ascending and supports `search`, `nurtureCategory`, `assignedTo`, `requalificationStatus`, `sortBy`, `sortOrder`, `page`, and `limit` (5, 10, 25, or 50).

```http
GET /api/v1/leads/nurture?nurtureCategory=Budget%20timing&requalificationStatus=Pending&sortBy=followUpAt&sortOrder=asc&page=1&limit=10
```

The record already contains the name, company, email/mobile, product/service interest, reason, category, due date, salesperson, last contacted time, next activity, score, and requalification state.

## 4. Requalify after follow-up

After contacting the prospect, call `POST /api/v1/leads/{leadId}/requalify`. `contactedAt` defaults to the current UTC time if omitted.

### Still not qualified

Send `outcome: "Still Not Qualified"` and a new timezone-aware `nextFollowUpAt`. The Lead stays `Nurture`, requalification status becomes `Still Not Qualified`, `lastContactedAt` is updated, and a supplied note is appended to Lead notes.

```json
{
  "outcome": "Still Not Qualified",
  "contactedAt": "2027-01-15T05:00:00Z",
  "nextFollowUpAt": "2027-02-15T10:00:00+05:30",
  "nextFollowUpActivity": "Check budget approval again",
  "notes": "Customer asked us to follow up next month"
}
```

### Qualified

Send `outcome: "Qualified"`. The Lead moves to `Qualified`, qualification outcome and requalification status are recorded, and the active Nurture follow-up date/activity are cleared. Lead history records the requalification.

Generic edit/status endpoints cannot move a Nurture record directly to Qualified; this ensures the requalification action records contact time and outcome.

## 5. Conversion boundary

`POST /api/v1/leads/{leadId}/convert` returns `409` unless the Lead is Qualified. A Qualified Lead currently receives `501` because Account and Contact owner APIs and the atomic conversion contract are not yet connected. Once integrated, conversion must match or create Account/Contact and then create a linked Opportunity without duplicating existing CRM customers. No Opportunity should be created for Not Qualified or Nurture records.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/leads` | Search/filter/sort/paginate all active leads |
| POST | `/api/v1/leads` | Create Lead |
| PATCH | `/api/v1/leads/{leadId}` | Edit Lead fields |
| PATCH | `/api/v1/leads/{leadId}/status` | Update status with Nurture guard |
| POST | `/api/v1/leads/{leadId}/nurture` | Record Not Qualified result and move to Nurture |
| GET | `/api/v1/leads/nurture` | Nurture queue |
| POST | `/api/v1/leads/{leadId}/requalify` | Record requalification outcome |
| POST | `/api/v1/leads/{leadId}/convert` | Qualified-only conversion placeholder |
| GET | `/api/v1/leads/{leadId}/history` | Read local Lead history |
| POST / GET | `/api/v1/leads/{leadId}/notes` | Add/list Lead notes |

## Dependencies and limits

- `followUpAt` and `nextFollowUpActivity` are stored on the Lead. This update does not automatically create a separate `/api/v1/follow-ups` record because the existing Follow-ups contract has no Lead UUID relationship. Notification delivery is not implemented.
- `assignedTo` remains a display-name string; HR employee lookup is pending.
- Lead score is stored as supplied. No scoring formula or thresholds are defined.
- Nurture categories are free-form; no company category taxonomy was specified.
- Tenant isolation comes from the existing authenticated context. Shared DRBAC permission scopes and centralized audit integration remain platform integration tasks.
- Pytest was not run for this update.
