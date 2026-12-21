# Pixtron CRM – Marketing Module Documentation

Location: `Frontend/src/pages/marketing/`

The **Marketing** module has two main sections:
1. **Campaign** (`marketing/campaign/Campaign.tsx`)
2. **Expo** (`marketing/expo/Expo.tsx`)

---

## 1. Campaign (`marketing/campaign/Campaign.tsx`)

### Summary KPI Cards
1. **Total Campaigns**
2. **Active Campaigns**
3. **Scheduled Campaigns**
4. **Completed Campaigns**
5. **Total Leads Generated**

### Header & Toolbar
- **Create Campaign** button: Opens `CampaignFormModal`.
- **Search:** Filters by *Campaign Name*.
- **Refresh (`RefreshCw`):** Resets search and filters.
- **Columns (`Columns3`):** Column visibility button.
- **Sort (`ArrowUpDown`):** Sort ascending/descending by *Date Created*.
- **Three Dots (`⋮`):**
  - **Delete:** Bulk-deletes selected campaigns (disabled when 0 selected).
  - **Filter** (hover or click): Filter by *Campaign Type*, *Campaign Status*, and *Assigned Employee*, with **Clear Filters**.

### Campaign Listing Table & Row Actions
- **Columns:** Checkbox + Edit (`Pencil`), Campaign Name (opens Details), Campaign Type, Start Date, End Date, Assigned Employees, Target Audience, Budget (`₹`), Leads Generated, Campaign Status (`Draft | Scheduled | Active | Paused | Completed | Cancelled`), Created By, Date Created.
- **Row `⋮` Menu:** *View Campaign*, *Edit Campaign*, *Duplicate Campaign*, *Pause Campaign* (when Active), *Resume Campaign* (when Paused), *Mark as Completed*, *Cancel Campaign*.
- **Pagination:** Page size (`5, 10, 25, 50`) and Previous/Next navigation.

### Create / Edit Campaign Modal (`CampaignFormModal`)
- **Fields:**
  - `Campaign Name *`
  - `Campaign Type *` (`Email Campaign | Telecalling Campaign | SMS Campaign | WhatsApp Campaign | Social Media Campaign`)
  - `Campaign Objective *`
  - `Start Date *`, `End Date *`
  - `Campaign Budget (₹)`
  - `Campaign Owner`
  - `Target Audience` (`Existing Customers | CRM Leads | Contacts | Existing Customers & Leads | Custom Recipient List`)
  - `Status`
  - **Dynamic Type-Specific Fields:**
    - *Email Campaign:* `Email Subject *`, `Message / Content`
    - *Social Media Campaign:* `Social Media Platform` (`LinkedIn | Facebook | Instagram | Other`), `Message / Content`
    - *SMS / WhatsApp Campaign:* `Message / Content`
  - `Description`
- **Buttons:** **Save Campaign**, **Cancel**.

### Dedicated Campaign Details Page
- **Header:** Back button, Campaign Name, Type, Dates, Owner, Status badge, **Simulate Execution** button.
- **Tabs:**
  1. **Overview:** Campaign details & quick metrics (Target Recipients, Leads Generated).
  2. **Target Audience:** Segment & recipient count.
  3. **Performance:** Simulated metrics (*Delivered*, *Opened / Read*, *Responses*, *Leads Generated*).
  4. **Activities:** Campaign creation & activity log.
  5. **Generated Leads:** Table of leads generated from the campaign.

---

## 2. Expo (`marketing/expo/Expo.tsx`)

### Summary KPI Cards
1. **Total Expos**
2. **Upcoming Expos**
3. **Ongoing Expos**
4. **Completed Expos**
5. **Leads Collected**
6. **Total Expenses** (`₹`)

### Header & Toolbar
- **Create Expo** button: Opens `ExpoFormModal`.
- **Search:** Filters by *Expo Name*.
- **Refresh (`RefreshCw`):** Resets search and filters.
- **Columns (`Columns3`):** Column visibility button.
- **Sort (`ArrowUpDown`):** Sort ascending/descending by *Start Date*.
- **Three Dots (`⋮`):**
  - **Delete:** Bulk-deletes selected expos (disabled when 0 selected).
  - **Filter** (hover or click): Filter by *Expo Type*, *City*, and *Expo Status*, with **Clear Filters**.

### Expo Listing Table & Row Actions
- **Columns:** Checkbox + Edit (`Pencil`), Expo Name (opens Details), Expo Type, Organizer, Venue & City, Dates, Booth, Assigned Team, Leads, Budget (`₹`), Status (`Planned | Upcoming | Ongoing | Completed | Cancelled`).
- **Row `⋮` Menu:** *View Expo*, *Edit Expo*, *Start Expo*, *Mark as Completed*, *Cancel Expo*.
- **Pagination:** Page size (`5, 10, 25, 50`) and Previous/Next navigation.

### Centered Modals
- **Create / Edit Expo Modal (`ExpoFormModal`):**
  - Fields: `Expo Name *`, `Expo Type *` (`Industrial | Pharmaceutical | Packaging | Automation | Manufacturing | Technology | Other`), `Organizer Name`, `Status`, `Start Date *`, `End Date *`, `Venue Name *`, `City *`, `Booth Number`, `Hall Number`, `Team Lead`, `Planned Budget (₹)`, `Description`.
  - Buttons: **Save Expo**, **Cancel**.
- **Add Visitor / Lead Modal (`AddVisitorModal`):**
  - Fields: `Visitor Name *`, `Company Name *`, `Designation`, `Mobile Number *`, `Email`, `Industry`, `Interested Product` (populated from `useProductsStore()` Hardware & Software), `Assigned Employee *`, `Follow-up Date`.
  - Buttons: **Save Visitor**, **Cancel**.
- **Add Expense Modal (`AddExpenseModal`):**
  - Fields: `Expense Title *`, `Expense Category *` (`Stall Booking | Stall Design / Decoration | Travel | Accommodation | Transportation | Marketing Materials | Product Transportation | Other`), `Amount (₹) *`, `Expense Date *`, `Vendor / Supplier`, `Paid By`.
  - Buttons: **Save Expense**, **Cancel**.

### Dedicated Expo Details Page
- **Tabs:**
  1. **Overview:** KPI cards (Total Visitors/Leads, Qualified/Converted, Planned Budget, Actual Expenses) + Event & Venue info.
  2. **Assigned Team:** List of assigned employees & Team Lead.
  3. **Products Displayed:** Hardware & Software products showcased.
  4. **Visitors & Leads:** **+ Add Visitor / Lead** button, visitor table, and **Create CRM Lead** action (sets `crmLeadRef` and marks `Converted`).
  5. **Expenses:** Planned vs. Actual vs. Remaining budget summary, **+ Add Expense** button, and expense table.
  6. **Performance:** Total Leads, Qualified Leads, Total Expenses, and Cost per Lead (`₹`).
  7. **Activity History:** Chronological log of expo actions.

---

## 3. In-Depth Functional Behaviour

### Campaign (`Campaign.tsx`)
- **Dynamic KPIs & Filtering:** All 5 KPI cards (*Total Campaigns*, *Active*, *Scheduled*, *Completed*, *Total Leads Generated*) recalculate live whenever campaigns are created, duplicated, status-changed, or bulk-deleted.
- **Type-Specific Form Logic (`CampaignFormModal`):** Choosing a `Campaign Type` dynamically switches the form fields:
  - *Email Campaign:* `Email Subject *` + `Message / Content`
  - *Social Media Campaign:* `Social Media Platform` (`LinkedIn | Facebook | Instagram | Other`) + `Message / Content`
  - *SMS / WhatsApp Campaign:* `Message / Content`
  - *Telecalling Campaign:* Standard objective, dates, owner, and audience fields
- **Lifecycle & Bulk Actions:**
  - Row `⋮` menu handles *View*, *Edit*, *Duplicate* (creates a `Draft` copy), *Pause / Resume* (`Active ↔ Paused`), *Mark as Completed*, and *Cancel*.
  - Toolbar `⋮` → **Delete** removes all checkbox-selected campaigns.
- **Details & Execution Simulation:** Clicking a campaign opens its 5-tab details page (*Overview*, *Target Audience*, *Performance*, *Activities*, *Generated Leads*). Clicking **Simulate Execution** sets the status to `Active` and displays simulated delivery, open/read, response, and lead metrics.

### Expo (`Expo.tsx`)
- **Dynamic KPIs & Filtering:** All 6 KPI cards (*Total Expos*, *Upcoming*, *Ongoing*, *Completed*, *Leads Collected*, *Total Expenses*) update automatically as expos, visitors, or expenses change.
- **Shared Product Catalogue Integration:** `AddVisitorModal` reads Hardware & Software product names from `useProductsStore()` (`productsStore.ts`) so booth visitors can be linked to actual Pixtron products.
- **Visitor → CRM Lead Conversion:**
  - Inside **Visitors & Leads**, clicking **Create CRM Lead** on a visitor generates a `LD-2026-XXX` reference, marks the visitor as `Converted`, and replaces the button with the linked lead reference (preventing duplicate lead creation).
- **Budget, Expenses & Performance:**
  - **Expenses** calculates `Total Actual Expenses` and `Remaining Budget` (`Planned Budget − Actual Expenses`) live as new expenses are added via `AddExpenseModal`.
  - **Performance** computes `Qualified Leads` and `Cost per Lead` (`Total Expenses ÷ Total Leads`).
  - **Activity History** automatically logs expo creation, visitor additions, and expense entries.


---

## 4. Backend implementation notes and current UI limitations

### 4.1 Source of truth

Both Marketing pages initialize records from in-file sample arrays and keep changes in React component state only. There is no marketing localStorage persistence or API integration. Refreshing/reopening the page restores sample data. Treat all sample IDs, users, leads, recipient counts, activity entries, expense amounts, and metrics as demonstration data.

The backend should persist the records and derive list totals and detail summaries. Use stable IDs for employee, campaign, expo, product, and CRM lead relations. The UI presently stores display-name strings in several places; those should become foreign keys in requests and responses should supply display names for rendering.

### 4.2 Campaign model and behavior

Campaign record fields used by the UI:
- Identity: id, name, type, objective, description.
- Schedule/ownership: startDate, endDate, owner, assignedEmployees.
- Audience: targetAudience, recipientCount.
- Budget/performance: budget, leadsGenerated.
- Lifecycle/audit: status, createdBy, dateCreated.
- Conditional content: subject (email), messageContent, platform (social media).

Types: Email Campaign, Telecalling Campaign, SMS Campaign, WhatsApp Campaign, Social Media Campaign. Statuses: Draft, Scheduled, Active, Paused, Completed, Cancelled. The form requires campaign name, type, objective, start/end dates; exposes budget, owner, audience, status, description, and type-specific content. Email uses a required subject and optional message; Social Media uses platform (LinkedIn, Facebook, Instagram, Other) and message; SMS/WhatsApp use message; Telecalling has no channel-specific form data. Audience options shown include Existing Customers, CRM Leads, Contacts, Existing Customers & Leads, and Custom Recipient List.

The list supports campaign-name search, type/status/assigned-employee filters, sorting, column visibility, pagination (5/10/25/50), row selection and bulk deletion. Row actions view/edit/duplicate/pause/resume/complete/cancel. Duplicate creates a new Draft campaign. KPIs show total, active, scheduled, completed, and total leads generated.

Campaign details contain:
- Overview: campaign metadata, owner/team, objective, description, content, target recipient count, leads, budget, cost per lead.
- Target Audience: selected segment, recipient count, owner.
- Performance: delivered, opened/read, responses, leads.
- Activities: currently only a creation activity is rendered.
- Generated Leads: a table with lead name, company, source, assigned employee, and status; current content is a static sample row rather than campaign-linked lead records.

Important: “Simulate Execution” currently only changes campaign status to Active. Delivered/opened/responses are calculated from hard-coded ratios (94%, 58%, 14%) and are explicitly labeled simulated sample data. The backend must not present these as actual channel results. Real delivery requires a provider integration and event/callback model; until then, store metrics as absent/unavailable or explicitly mark them simulated. Define status transitions server-side and record each transition in an activity log.

### 4.3 Expo model and behavior

Expo fields used by the UI:
- Identity/event: id, name, type, organizer, description.
- Venue: venue, address, city, state, country.
- Schedule: startDate, endDate, boothNumber, hallNumber.
- Team: assignedTeam, teamLead.
- Budget/lifecycle/audit: budget, status, createdBy.
- Relationships: products displayed, visitor/lead records, expenses, activity events.

Types: Industrial, Pharmaceutical, Packaging, Automation, Manufacturing, Technology, Other. Statuses: Planned, Upcoming, Ongoing, Completed, Cancelled. The create/edit form requires name, type, start/end dates, venue name, and city; accepts organizer, venue/address geography, booth/hall, assigned team/team lead, budget, status, and description. The UI record contains assignedTeam and products arrays even though the summarized form may not expose their full management controls; APIs should support those relationships.

Expo listing supports search by name, filters by type/city/status, sorting, visible columns, pagination (5/10/25/50), selection/bulk deletion, view/edit, start, complete, and cancel actions. KPIs show total/upcoming/ongoing/completed expos, visitors/leads collected, and actual expenses.

Expo details tabs:
- Overview: event/venue details, team lead, visitors/leads count, qualified/converted count, planned budget and actual expenses.
- Assigned Team: employee membership and team-lead indicator.
- Products Displayed: hardware/software products showcased.
- Visitors & Leads: add visitor and view/update visitor lead records; create a CRM lead.
- Expenses: actual expenses, planned budget, remaining budget.
- Performance: lead counts, expense total, cost per lead.
- Activity History: event actions.

Visitor/lead fields: id, visitorName (required), companyName (required), designation, email, mobile (required), industry, interestedProduct, assignedEmployee (required), status, followUpDate, crmLeadRef. Statuses: New, Contacted, Interested, Qualified, Disqualified, Follow-up Required, Converted. The add visitor form defaults new records to New and asks for a follow-up date. Product selector draws names from the Inventory hardware/software catalog; implement this as a product reference where available, while allowing a nullable product interest.

Expense fields: id, title (required), category (required), date, vendor, paidBy, amount (required). Categories: Stall Booking, Stall Design / Decoration, Travel, Accommodation, Transportation, Marketing Materials, Product Transportation, Other. Store amount as a non-negative decimal and currency (the current UI assumes INR). Expense create logs an expo activity. Planned budget is not a purchase authorization; do not block expense entries exceeding budget because the UI explicitly shows negative remaining budget/over-budget utilization.

Visitor-to-CRM conversion currently generates a mock LD-2026-XXX reference, updates the visitor to Converted, and prevents duplicate conversion by replacing the action with the reference. Backend conversion must create or link a real CRM Lead and persist its ID/reference atomically with the visitor update. Repeated requests must be idempotent so retries cannot create duplicate CRM leads. Include source attribution to the expo and preserve visitor details, assigned employee, interested product, and follow-up date where supported by the CRM lead model.

Expo performance formulas in the UI:
- Actual expenses = sum of expense amounts.
- Remaining budget = planned budget minus actual expenses (may be negative).
- Qualified/converted total = visitor rows whose status is Qualified or Converted.
- Cost per lead is currently actual expenses divided by all visitors, not qualified leads, and displays zero when visitor count is zero. The global “Leads Collected” KPI sums visitor rows.
These metrics should be named and defined consistently in backend responses.

## 5. Suggested marketing API surface

Route names are proposals; follow the backend’s existing versioning, authentication, pagination, and response conventions.

| Resource | Suggested operations | Purpose |
|---|---|---|
| Campaigns | GET/POST /marketing/campaigns; GET/PATCH/DELETE /marketing/campaigns/{id}; bulk delete | Campaign listing, creation, editing, detail and deletion |
| Campaign lifecycle | POST /marketing/campaigns/{id}/actions with pause/resume/complete/cancel/execute (or dedicated action routes) | Validate transitions and append activity records |
| Campaign audience | GET/PUT /marketing/campaigns/{id}/audience; optional audience preview endpoint | Resolve selected segment or custom recipient list and recipient count |
| Campaign performance | GET /marketing/campaigns/{id}/performance; POST provider event/callback endpoint if real integrations are added | Store actual delivery/open/response metrics with source and timestamps |
| Campaign leads | GET /marketing/campaigns/{id}/leads; create/link campaign-sourced leads through CRM lead service | Show real generated leads and preserve attribution |
| Campaign activities | GET /marketing/campaigns/{id}/activities | Audit and user-visible timeline |
| Expos | GET/POST /marketing/expos; GET/PATCH/DELETE /marketing/expos/{id}; bulk delete | Expo CRUD, list filters, aggregate summaries |
| Expo lifecycle | POST /marketing/expos/{id}/actions with start/complete/cancel | Validate and audit status changes |
| Expo team/products | GET/PUT /marketing/expos/{id}/team; GET/PUT /marketing/expos/{id}/products | Assign employees/team lead and products showcased |
| Expo visitors | GET/POST /marketing/expos/{id}/visitors; GET/PATCH/DELETE /marketing/expos/{id}/visitors/{visitorId} | Visitor capture, qualification and follow-up updates |
| Visitor conversion | POST /marketing/expos/{id}/visitors/{visitorId}/convert-to-lead | Idempotently create/link a CRM lead |
| Expo expenses | GET/POST /marketing/expos/{id}/expenses; GET/PATCH/DELETE /marketing/expos/{id}/expenses/{expenseId} | Capture actual event costs and calculate totals |
| Expo activities | GET /marketing/expos/{id}/activities | Activity history |
| Marketing summaries | GET /marketing/campaigns/summary; GET /marketing/expos/summary | KPI cards and aggregate totals |

List endpoints should support q, relevant filters, sortBy, sortDirection, page, and pageSize and return items, total, page, pageSize. Provide detail endpoints with nested/expanded summaries or separate tab endpoints as appropriate. Write payloads should use employee/product/lead IDs rather than names. Use ISO-8601 dates/timestamps, field-level validation errors, and conflict responses for invalid lifecycle transitions or duplicate conversions.

## 6. Validation and data integrity

- Require campaign name, type, objective, valid start/end dates, and non-negative budget. End date must not precede start date. Validate campaign-specific subject/platform requirements.
- Require expo name/type, valid date range, venue and city, non-negative planned budget. Team lead should be a member of assigned team or the backend should define whether it is implicitly assigned.
- Require visitor name, company, mobile, and assigned employee; validate email format when supplied. Follow-up date may be empty if the UI allows it.
- Require expense title/category/date and amount >= 0. Preserve vendor and paid-by employee as optional/nullable if blank.
- Enforce allowed status transitions and write activity entries for lifecycle changes, edits, visitor creation/update/conversion, and expense changes. Capture actor ID and timestamp on server.
- Apply tenant/organization scoping and role permissions to all records. Suggested permission distinction: campaign/expo read, manage metadata, execute/status-change, capture/convert leads, manage expenses.
- Prefer archive/soft delete when records have linked leads, expenses, or activity history. Bulk delete should return deleted and blocked IDs instead of silently dropping related data.
- Use transactions for visitor-to-lead conversion and prevent duplicate CRM lead creation under retries/concurrent requests.

## 7. Backend acceptance scenarios

1. Create, search, filter, sort, paginate, edit, duplicate, status-transition, and delete campaigns.
2. Campaign audience resolution returns a stable recipient count; campaign details do not report simulated delivery data as actual delivery.
3. Campaign activities and generated lead table are backed by records with campaign source attribution.
4. Create and maintain expo details, assigned team, and showcased product relations.
5. Add visitors, update lead qualification/follow-up, and convert a visitor to a CRM lead exactly once.
6. Add expenses and return correct actual spend, remaining budget, and cost-per-lead calculations, including zero leads and over-budget cases.
7. Expo and campaign KPI endpoints agree with list/detail data and apply consistent date/status filters.
8. All reads and writes are scoped to the authenticated tenant and user permissions; audit entries retain the actor and timestamp.

## 8. Decisions to align with frontend/product owner

- Should campaign audience be a named segment only, or should custom recipient lists have persisted members and consent/unsubscribe state?
- Which campaign channels will be integrated, and what delivery/open/response events can each provider actually report?
- Is campaign recipientCount manually set, previewed from CRM segments, or snapshotted at execution time?
- Should assignedEmployees be independent campaign members or should owner always be a member?
- What exact status transition graph is allowed, especially for editing active campaigns and restarting completed/cancelled campaigns?
- Which CRM lead fields can be populated from an expo visitor, and which lead statuses should map back to visitor status?
- Are marketing expenses always INR, or should currency be stored per expo/expense?
- Should products displayed be snapshot names or live references to inventory products (including behavior when a product is archived)?

