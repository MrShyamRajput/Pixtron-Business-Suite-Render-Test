# Pixtron Business Management Suite
## Daily Development Blueprint — 10 December 2026
**Version:** 1.2 | **Status:** Backend foundation verified by user-provided test output.

## 1. Objective and scope
Develop only the backend foundation, authentication and tenant-based company registration. Target schedule: 10:00 AM–1:00 PM authentication (including foundation); 2:00–6:00 PM tenant management and integration testing. This is a target, not a completion guarantee.

## 2. Approved technology and architecture
- Python 3.12, FastAPI, Pydantic v2; modular monolith.
- Service and repository layers; dependency injection for replaceable repositories.
- In-memory repositories only. Do not create or connect a database, ORM models or migrations today.
- REST API prefix `/api/v1/`; Swagger/OpenAPI; Pytest unit and integration tests.
- Environment-based secrets and separate development, staging and production configuration. No hardcoded credentials.
- Standardized API responses and errors; UUID identifiers; UTC timestamps; Git feature branches and code reviews.
- Suggested structure: `app/core`, `app/modules/auth`, `app/modules/tenants`, `app/modules/subscriptions`, `app/shared`, `tests`. Exact structure is an implementation suggestion.

## 3. Account and authorization rules
- Super Admin is a platform-level account with no tenant association. No public Super Admin registration; bootstrap through secure initialization. With in-memory storage, initialization must run within the serving process or its startup lifecycle, not a separate process whose memory is lost.
- Only Super Admin can register, activate, deactivate and administer companies and assign subscriptions.
- Initial Company Admin is created during company registration and manages only their own company.
- Globally unique user email; one company membership per tenant user. No multiple-company membership or tenant selection. Multiple device sessions are allowed.
- Default roles: Super Admin, Company Admin, Manager, HR, Employee. Today implement only the access checks necessary for Super Admin and Company Admin. Keep interfaces compatible with future DRBAC (dynamic custom roles, module/action permissions, revocation and privilege-escalation prevention).

## 4. Authentication operations
| Operation | Approved behavior |
|---|---|
| Initial Super Admin | Secure bootstrap; no public signup |
| Login | Common email/password API for all users |
| Password storage | Argon2id hashing, never plaintext |
| First-time setup | Single-use, expiring email invitation link |
| MFA | TOTP authenticator application mandatory for Super Admin and Company Admin; enrollment and verification before granting full access |
| Access token | JWT, 15-minute validity |
| Refresh token | Rotation; maximum session lifetime 7 days |
| Idle timeout | 15 minutes of inactivity, enforced server-side |
| Logout | Revoke current session or all device sessions |
| Forgot/reset password | Single-use, expiring email reset link; generic response to avoid account enumeration |
| Change password | Authenticated password change |
| Failed attempts | Rate limiting and temporary account lockout |
| Access validation | Check identity, session, role, tenant status and subscription on protected requests |
| Audit | Successful/failed logins and security events; never log passwords, tokens or MFA secrets |
| Email | Mock transactional email service today; real provider later |

Implementation safeguards: use server-side session records in memory for immediate revocation and inactivity checks; reject revoked sessions even when JWT has not expired. Store refresh/reset/invitation token digests where applicable; rotate refresh tokens atomically and reject reuse. Keep TOTP secrets confidential; rate-limit MFA verification and prevent code replay. Mock email links must be accessible only in controlled development/testing, not public responses or ordinary logs.

## 5. Tenant and subscription operations
- Register company, generate unique UUID tenant ID, create initial Company Admin, assign subscription and activate tenant under Super Admin control.
- View/list companies, search/filter, view details, update, activate/deactivate and soft delete. No permanent deletion.
- Create configurable subscription plans and assign them manually; validate subscription dates and block tenant access when expired or inactive. No payment gateway or billing engine today.
- Send account setup invitation using mock email service.
- Maintain company management audit events (actor, action, tenant, timestamp, outcome).
- Reject cross-tenant access, including attempts to supply another tenant ID. Derive tenant context from authenticated identity, not untrusted client input.
- Ensure registration does not leave partial company/admin records on failure; enforce email uniqueness.

### Registration fields
| Field | Requirement |
|---|---|
| Company name | Required |
| Company email | Required |
| Company phone | Required |
| Company address | Required |
| Country | Required |
| GST/tax number | Optional |
| Company Admin name | Required |
| Company Admin email | Required |
| Company Admin phone | Optional |
| Subscription plan | Required |
| Subscription start date | Required |
| Subscription expiry date | Required |

## 6. Approved onboarding workflow
1. Initialize Super Admin securely.
2. Super Admin logs in and completes MFA (enroll on first use).
3. Register company and generate tenant UUID.
4. Create initial Company Admin account.
5. Assign subscription plan and dates.
6. Activate tenant.
7. Send account setup invitation via mock email.
8. Company Admin sets password and enrolls in MFA.
9. Company Admin logs in using common authentication API and verifies MFA.
10. Validate session, role, tenant status and subscription; allow authorized company context. Actual dashboard UI is outside today's scope.

## 7. Future database contract (design constraint only)
Agreed direction: one PostgreSQL database, shared tables, UUID `tenant_id` on tenant-specific records, and PostgreSQL Row-Level Security (RLS). Global tables such as subscription plans and permission definitions need not carry tenant IDs; the company primary key identifies its tenant. Keep repository interfaces tenant-aware. Do not implement PostgreSQL or RLS today. Logical isolation is not a physically separate database per company; per-tenant backup/restore requires additional design. Future DB integration must enforce tenant-aware relationships and test RLS with a non-bypass application role.

## 8. Implementation sequence and acceptance checks
- [x] Create project foundation and configuration.
- [x] Implement initial in-memory user repository, authentication foundation service and secure Super Admin bootstrap (remaining authentication operations below).
- [ ] Implement password setup/reset/change, login, MFA, session refresh and revocation, security audit and mock email.
- [ ] Implement subscription plans and tenant registration/management, initial admin invitation and tenant authorization.
- [ ] Test successful Super Admin login, registration, activation, invitation, Company Admin password setup and MFA login.
- [ ] Test invalid credentials, MFA failure, duplicate email, expired/reused tokens, inactivity, refresh rotation, logout and session revocation.
- [ ] Test inactive/expired tenants, unauthorized company registration, cross-tenant requests, soft deletion and audit events.
- [ ] Record actual completed work, commands, tests and blockers before ending the session.

## 9. Boundaries and remaining implementation choices
- No database, frontend, full DRBAC, employee management, department/team management or other business modules today.
- In-memory state disappears on restart; use a single worker for this development implementation. It is not production-ready or suitable for real customer data.
- Exact rate-limit/lockout thresholds, invitation/reset token lifetimes, MFA recovery process and JWT signing configuration were not explicitly finalized. Proposed defaults for review: five failed attempts/15-minute temporary lock, reset link 15 minutes, invitation 24 hours. Do not treat these as approved; confirm before implementing the relevant feature. Real email provider remains deferred. Recovery codes were recommended but not confirmed.
- Earlier full modules PDF has not been reverified; this document covers only the confirmed daily scope from the discussion, not the entire product.

## 10. Handover checkpoint
### Milestone 1 — Backend foundation (10 December 2026)
- Windows, Python 3.12.1, Git 2.44.0 verified. Project: `Desktop/Pixtron-Business-Suite/backend`; virtual environment in parent folder `.venv`.
- Folder tree verified: `app/core`, `app/modules/auth`, `app/modules/tenants`, `app/modules/subscriptions`, `app/shared`, `tests`, `docs`.
- Configuration and server startup confirmed by user; health, Swagger and OpenAPI verified by tests. No database integration reported.
- Commands used: `py -3.12 -m venv .venv`, `python -m pip install -r requirements.txt` (from backend), `python -m uvicorn app.main:app --reload`, `python -m pytest tests/ -v`.
- Test output: 3 passed in 1.18s (`test_health_check`, `test_swagger_documentation`, `test_openapi_schema`). Earlier missing requirements path and missing uvicorn resolved sufficiently for tests to run.
- Nonblocking warnings: pytest-asyncio fixture loop scope unset; Starlette HTTPX deprecation. Proposed `pytest.ini` configuration not yet verified; dependency compatibility and version pinning pending.
- Git initialization/upload deferred by user until repository link is supplied. Parent-level `.venv` must be ignored at eventual repository root.
- No direct inspection of local source files; verification based on user-provided outputs and confirmations.
- Next step: implement authentication domain models, repository contracts and in-memory user repository with uniqueness and tenant membership tests; then Argon2id and secure in-process Super Admin bootstrap. Authentication policy choices in section 9 remain unapproved.

### Milestone 2 — Authentication foundation (10 December 2026)
- Verified user-provided final output: `26 passed, 1 warning in 3.93s` using `python -m pytest tests/ -v` from backend. Earlier checkpoints: 8 model/foundation tests, 14 repository/foundation tests, 20 existing tests passed during bootstrap test placement failure. Final suite confirms all 26.
- Files implemented: `app/modules/auth/enums.py`, `models.py`, `repositories.py`, `services.py`, `dependencies.py`, `app/core/security.py`; updated `app/core/config.py`, `app/main.py`, `.env`, `.env.example`, `tests/test_auth.py`, `tests/test_health.py`; `pytest.ini` user confirmed created.
- User dataclass uses UUID, UTC timestamps, string role for future custom roles, normalized email, tenant association validation, invited/active/inactive status; password hash and MFA secret excluded from repr (not a serialization security boundary).
- UserRepository contract: create, global internal email lookup, tenant-scoped ID lookup. In-memory implementation uses RLock, email index and defensive copies. Duplicate email and cross-tenant ID lookup tests passed. Update/atomic mutation operations still pending.
- Argon2id hash/verify/rehash helpers tested; library defaults selected. Bootstrap uses environment credentials (SecretStr for password), creates active platform admin with no tenant and MFA not enrolled; duplicate initialization and identity conflict tested. FastAPI lifespan initializes repository and bootstrap in serving process; dependency wiring tested directly, not full HTTP authorization.
- Startup command: `python -m uvicorn app.main:app --workers 1`. Startup user confirmed; integration tests use TestClient context manager. Test suite currently uses configured bootstrap credentials for startup tests; isolate with test-only settings before CI. Never record actual credentials.
- Resolved empty repositories.py import failure and misplaced bootstrap tests. Remaining one warning; last identified warning was Starlette HTTPX deprecation, final warning text not supplied. Dependency pinning pending. Git deferred, no database/ORM/migrations. Parent .venv ignore pending at repository root.
- Next step: confirm login rate-limit/lockout thresholds and password policy; implement credential validation, security audit and limited MFA challenge flow. Do not issue full access tokens before MFA. JWT signing, reset/invitation lifetimes and MFA recovery remain unapproved. No login, MFA, session, tenant or subscription API implemented yet. No direct inspection of local source; status based on user outputs.

### Prompt for a new chat
Read this Markdown blueprint completely. Continue Pixtron backend development for 10 December 2026 from the latest verified checkpoint. Preserve approved scope, single-company membership, onboarding flow and security requirements. Do not create or connect a database or add unrelated features. Ask only necessary unresolved implementation questions, proceed step by step, and update this file with actual completed work, commands, tests, blockers and the next step. Never mark proposed or untested work as complete.
