# Pixtron CRM – React Frontend

Multi-module enterprise CRM frontend built with React, TypeScript, Vite, and Tailwind CSS.

## Environment & Requirements

- **Node.js**: `v20.x` or `v22.x` LTS
- **Package Manager**: `npm` (lockfile: `package-lock.json`)
- **Backend URL**: Configured via `VITE_CRM_API_BASE_URL` in `.env` (see `.env.example`, defaults to `http://localhost:8000` for local FastAPI development).

## Install, Run & Build

```bash
npm install
cp .env.example .env
npm run dev      # Local development server (Vite)
npm run build    # TypeScript check (tsc -b) + production bundle
```

## CRM Module – Screens & Expected FastAPI Endpoints

All CRM API calls use `src/api/crmClient.ts` (`CRM_API_BASE_URL`), leaving non-CRM modules unaffected.

| Screen | File | Expected FastAPI Endpoints |
|---|---|---|
| Leads | `src/pages/crm/leads/Leads.tsx` | `GET/POST /api/v1/leads`, `PATCH/DELETE /api/v1/leads/{id}` |
| Contacts | `src/pages/crm/contacts/Contacts.tsx` | `GET/POST /api/v1/contacts`, `PATCH/DELETE /api/v1/contacts/{id}` |
| Accounts | `src/pages/crm/accounts/Accounts.tsx` | `GET/POST /api/v1/accounts`, `PATCH/DELETE /api/v1/accounts/{id}` |
| Opportunities | `src/pages/crm/opportunities/Opportunities.tsx` | `GET/POST /api/v1/opportunities`, `PATCH/DELETE /api/v1/opportunities/{id}` |
| Follow-ups | `src/pages/crm/followups/FollowUps.tsx` | `GET/POST /api/v1/follow-ups`, `PATCH/DELETE /api/v1/follow-ups/{id}` |

## Authentication & Shared Dependencies

- **Authentication**: Bearer token read from `localStorage` (`pixtron_access_token` / `token`) and attached via `Authorization: Bearer <token>` in `crmFetch`.
- **Shared Dependencies**: `react`, `react-dom`, `lucide-react`, `tailwindcss`, `vite`, `typescript`.
- **API Contract Note**: Leads, Contacts, Accounts, Opportunities, and Follow-ups lists and core actions use the FastAPI backend. CRM records are stored in backend memory and reset when it restarts. Document uploads belong to the separate Documents module and are outside this CRM integration.
