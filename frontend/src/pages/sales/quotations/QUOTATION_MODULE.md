# Sales Quotations — Backend API and Data Requirements

**Frontend source:** `Frontend/src/pages/sales/quotations/Quotations.tsx`

This handoff describes the quotation UI as implemented and the backend data and operations needed to persist it. The page currently uses an in-memory sample record and React state. It has no quotation API integration. The supplied Frontend API Implementation Guide does not define quotation endpoints; routes below are proposals to align with the backend.

## 1. Module behavior at a glance

The page has two modes:

1. **Quotation list:** search and open saved quotations.
2. **Create/Edit quotation:** edit a structured document in either a Form or Template Preview.

A quotation is a document with a status and a nested content object. The template preview is generated from that content and can be edited inline. “Print / Save PDF” invokes the browser print dialog; it does not upload a PDF or call a server PDF endpoint.

The current UI statuses are:

- `Draft`
- `Pending Approval`
- `Approved`

The available save operations are **Save as Draft** and **Submit for Approval**. Submit sets status to Pending Approval; editing and selecting Update Quotation also sets Pending Approval. The UI displays Approved, but has no approval/rejection action or approval history interface. Those actions need a backend workflow and, if required, a later UI control.

## 2. Data model

### 2.1 Quotation record

Recommended record fields:

| Field | Type | Meaning |
|---|---|---|
| `id` | UUID/string | Server-generated primary key |
| `status` | enum | Draft, Pending Approval, Approved |
| `doc` | object | Complete quotation content described below |
| `createdAt`, `updatedAt` | ISO timestamp | Server audit timestamps |
| `createdBy`, `updatedBy` | user ID/reference | Authenticated actor |
| `submittedAt`, `submittedBy` | nullable timestamp/reference | Approval submission audit |
| `approvedAt`, `approvedBy` | nullable timestamp/reference | Approval audit, when approved |
| `rejectedAt`, `rejectedBy`, `rejectionReason` | nullable | Suggested approval metadata |
| `tenantId` / organization scope | reference | Use authenticated tenant context |

The page currently uses an in-memory `id` such as `qt-<timestamp>`; the server should generate stable IDs. The displayed quotation reference is separate from this database ID.

### 2.2 Document fields

The form edits these fields inside `doc`. Text and section headings are intentionally editable, so persist the entire document content rather than hard-coding the template in the API.

| Group | Fields and types |
|---|---|
| Header and reference | `title: string`, `place: string`, `date: YYYY-MM-DD`, `currency: INR | USD | EUR | AED | GBP | SGD`, `referenceNo: string`, `revision: string` |
| Customer/addressee | `toCompany: string`, `toAddress: string` (multiline), `attention: string` |
| Subject and covering letter | `subject: string`, `intro: ListItem[]` |
| Sign-off | `signatory: string`, `designation: string`, `phone: string`, `email: string` |
| Front page | `showCover: boolean`, `coverImage: CoverImage | null`, `customerLogo: CoverImage | null` |
| Offer summary | `summaryTitle: string`, `summary: PairRow[]`, `summaryNote: string` |
| Scope | `scopeTitle: string`, `scope: ListItem[]` |
| Technical basis | `basisTitle: string`, `basis: PairRow[]` |
| Customer inputs and precedence | `inputsTitle: string`, `inputs: ListItem[]`, `precedenceLabel: string`, `precedenceText: string` |
| Commercial pricing | `commercialTitle: string`, `priceRows: PriceRow[]`, `showTax: boolean`, `gstPct: number`, `priceNote: string` |
| Commercial notes | `notesTitle: string`, `notes: ListItem[]` |
| Terms and conditions | `termsTitle: string`, `terms: PairRow[]` |
| General conditions | `generalTitle: string`, `general: ListItem[]` |
| MSME declaration | `showMsme: boolean`, `msmeTitle: string`, `msmeIntro: string`, `msmePoints: ListItem[]`, `msmeClosing: string` |

Nested row definitions:

- `ListItem = { id: string, text: string }`. Used for intro paragraphs, scope, customer inputs, notes, general conditions, and MSME points. Users can add, edit, and remove rows.
- `PairRow = { id: string, label: string, value: string }`. Used in offer summary, technical basis, and terms. Users can add, edit, and remove rows.
- `PriceRow = { id: string, description: string, quantity: string, price: string }`. Users can add, edit, and remove rows. Quantity is free text such as “1 Set”; it is not a numeric quantity field. Price is kept as text to allow blank values.
- `CoverImage = { src: string, name: string }`. The current browser code reads uploaded images as Base64 data URLs. Prefer a file upload endpoint and persist an asset URL/object key plus original filename rather than a large Base64 string in every quotation response.

### 2.3 Company letterhead

The Pixtron letterhead is a module-level constant, not editable per quotation. It currently contains company name, address lines, email, website, and phone. It appears in the rendered document but is not part of `QuotationDoc`. If company details need to vary by tenant or change over time, use company settings or snapshot the issuing-company details into a separate quotation field at creation. Keep historical quotations stable when company profile details change.

Text containing `{{company}}` is substituted with the constant company name when rendered. The stored content can keep that token; it is a presentation substitution, not a customer or company foreign key.

## 3. Pricing calculations

Current frontend calculations are:

- `basicTotal = sum(parseFloat(priceRows[i].price))`. Blank or unparsable values count as zero.
- `gstAmount = basicTotal × max(0, gstPct) / 100`.
- `grandTotal = basicTotal + gstAmount`.
- GST and Grand Total appear in the template only when `showTax = true`.
- The list shows Total Basic Price only.
- Currency affects formatting and symbols/locales.

Important: the UI does **not** multiply a row’s price by its quantity. Row quantity is a display string, and each row’s price is treated as that row’s entire basic amount. There is no line-level tax, discount, freight, installation charge, or tax-inclusive/exclusive setting in this quotation form. Do not derive a quantity-based extended amount without an agreed UI/model change.

Recommended backend behavior:

- Parse price text into a decimal amount for calculations while preserving a nullable/display representation if blank rows must remain editable.
- Return computed totals from the server for persisted quotations, or verify submitted derived totals against server calculations. Do not trust client-supplied totals as authoritative.
- Validate GST percent as non-negative and apply currency precision/rounding rules consistently.
- Define whether tax rounding is applied per quotation total or per line (current UI calculates once on the aggregate basic total).

## 4. Screens and user actions

### 4.1 List

Columns shown: Quotation No. (`doc.referenceNo`), Customer/Account (`doc.toCompany`), Machine/Product (`doc.title`), Date (`doc.date`), Total Basic Price, Status, Actions.

Search matches quotation reference, customer company, attention contact, title, and status. The current filter is client-side and case-insensitive. The list has:

- **New Quotation:** creates a blank document from the template and opens the form.
- **View quotation template:** opens Template Preview.
- **Edit in form:** opens the same quotation in Form.
- **No visible delete, duplicate, export, email/send, or approval action** on the list.

The default reference currently uses `QT-<year>-<1001 + current list count>`; it is client-generated, editable, and not collision-safe. The backend should generate a unique reference (or enforce uniqueness if manual references are required) and manage revision/version semantics. The UI permits editing both reference number and revision.

### 4.2 Form and template preview

The form presents these sections:

1. Front page toggle and optional machine/product image and customer logo.
2. Header and reference fields.
3. Customer name, attention contact, and address.
4. Subject and repeatable covering-letter paragraphs.
5. Signatory, designation, mobile, and email.
6. Offer summary heading, repeatable label/details rows, note.
7. Scope heading and repeatable bullet list.
8. Technical basis heading and repeatable label/details rows.
9. Customer inputs heading and repeatable bullet list, technical-precedence label and text.
10. Commercial heading, repeatable price rows, optional GST toggle/percentage, computed totals, price note.
11. Commercial notes heading and repeatable bullet list.
12. Terms heading and repeatable term/details rows.
13. General conditions heading and repeatable bullet list.
14. Optional MSME declaration: heading, intro, repeatable points, closing text.

Template Preview renders an A4 quotation. Inline Edit toggles direct editing of text and price values; adding/removing structured rows is done in Form. Preview controls include Edit in Form and Print / Save PDF.

### 4.3 Save behavior and validations

- **Cancel** returns to the list without saving the in-progress edit.
- **Save as Draft** creates or updates the record with status Draft.
- **Submit for Approval** creates or updates with status Pending Approval.
- When editing, the button label changes to Update Quotation but still saves Pending Approval.
- The only save-time validation in the current UI is that at least one price row exists. It does not require the row to have a description, quantity, or price; it does not require customer name/reference/date; it does not check email/phone formats or date validity.
- New records and edits remain in React component state only and are lost on reload. There is one initial sample quotation.

Backend should add required-field and uniqueness constraints deliberately and return field-level errors. Suggested minimum checks are valid date, supported currency, non-empty reference/title/customer, at least one meaningful price row for submission, non-negative numeric prices and GST, and unique reference/revision within tenant. Drafts may need looser rules than submission. Decide whether draft can be empty/partial and encode that in validation.

## 5. Approval, revisions, and downstream sales order linkage

The UI status model indicates an approval workflow, but only draft save and submission are implemented. Backend should define allowed transitions, for example:

- Draft → Pending Approval
- Pending Approval → Approved or back to Draft/Rejected (if rejection is supported)
- Approved → new revision or amendment; avoid silently overwriting a document already approved

Record each transition with actor, timestamp, prior/new status, and comments. The current UI has no approver identity, approval date, rejection reason, or activity timeline. Add those fields/endpoints if approval is in scope and coordinate the frontend controls separately.

The Sales Orders module has quotation reference fields and currently uses a separate hard-coded list of accepted quotations. There is no conversion action in this quotation UI, and quotation status here does not include Accepted. For real integration, define how an Approved quotation becomes Accepted and how Sales Order creation references the quotation ID, revision, customer, and approved amount. Do not infer acceptance from Approved without agreeing on the business workflow.

## 6. Suggested API surface

These are proposals; they are not present in the supplied API guide.

| Operation | Suggested endpoint | Purpose |
|---|---|---|
| List/search | `GET /api/v1/quotations?q=&status=&page=&limit=&sortBy=&sortOrder=` | Paginated quotation register |
| Create draft/submission | `POST /api/v1/quotations` | Create a quotation with doc content and initial Draft/Pending Approval status |
| Get detail | `GET /api/v1/quotations/{quotationId}` | Load full document and workflow metadata |
| Update draft | `PATCH /api/v1/quotations/{quotationId}` | Save content while in an editable status |
| Submit for approval | `POST /api/v1/quotations/{quotationId}/submit` | Validate and transition draft to Pending Approval |
| Approve/reject | `POST /api/v1/quotations/{quotationId}/approve`, `POST /api/v1/quotations/{quotationId}/reject` | Approval workflow and audit |
| Revisions | `POST /api/v1/quotations/{quotationId}/revisions`, `GET /api/v1/quotations/{quotationId}/revisions` | Preserve approved snapshots |
| Upload image | `POST /api/v1/quotation-assets` | Store cover image/customer logo and return asset ID/URL |
| Print/PDF file | `GET /api/v1/quotations/{quotationId}/pdf` (optional) | Server-rendered archival PDF if required |
| Convert to order | `POST /api/v1/quotations/{quotationId}/sales-orders` (optional) | Create a linked sales order from an accepted/approved revision |

List response should return stable pagination metadata and enough fields to render list columns (id, reference, revision, customer, title, date, currency, basic total, status). Detail response should include the full `doc`, computed totals, and workflow metadata. Write payloads should not include authoritative actor or calculated fields.

Example create payload:

```json
{
  "status": "Draft",
  "doc": {
    "title": "Machine / Product Name",
    "place": "Pune, India",
    "date": "2026-12-16",
    "currency": "INR",
    "toCompany": "Customer Company",
    "toAddress": "Customer address",
    "attention": "Contact Person",
    "referenceNo": "QT-2026-1002",
    "revision": "Revision 1.0",
    "subject": "Commercial Offer",
    "intro": [{ "id": "row-id", "text": "Covering letter paragraph" }],
    "priceRows": [
      { "id": "price-row-id", "description": "Equipment scope", "quantity": "1 Set", "price": "1250000" }
    ],
    "showTax": true,
    "gstPct": 18
  }
}
```

The example is abbreviated. The API should accept/return all document fields defined in Section 2.2 or explicitly version the document schema.

## 7. Data and audit recommendations

- Store quotation document content as structured JSON or normalized parent/child tables; if JSON, validate it against a versioned schema.
- Use decimal-safe money types, never binary floating-point for persisted monetary totals.
- Keep display text (row quantity, template paragraphs, terms) separate from numeric amount fields used in calculations.
- Store image assets separately and retain metadata/tenant access checks.
- Snapshot customer and issuer details needed to reproduce an approved quotation; do not depend only on mutable customer/company profiles.
- Preserve approved revisions and activity/audit events. Record actor and timestamps server-side.
- Scope all list/detail/update actions to the authenticated tenant and permissions. Return 401/403/404/409/422 according to the common API contract.
- Deletion is not exposed in the current UI. Prefer archive for quotations already submitted, approved, or linked to a sales order.

## 8. Key acceptance scenarios

1. Create a partial Draft, reload it from the API, and continue editing all document fields.
2. Create a complete draft and submit it; backend validates and records Pending Approval with actor/time.
3. Edit a draft and persist added/removed list, pair, and pricing rows with stable row IDs.
4. Search list by reference, company, attention contact, title, or status and return accurate totals/status.
5. Calculate basic, GST, and grand totals using the agreed pricing semantics and currency precision.
6. Upload, replace, remove, and reload cover/customer images without storing large data URLs inline.
7. Approve/reject through authorized actions and preserve each status transition and approved revision.
8. Reproduce a previously approved quotation even after customer/company profile updates.
9. Link an accepted approved revision to a sales order without relying on the current hard-coded accepted-quotation sample list.

