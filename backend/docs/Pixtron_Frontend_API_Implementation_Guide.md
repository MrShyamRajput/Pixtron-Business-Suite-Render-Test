# PIXTRON BUSINESS MANAGEMENT SUITE
Frontend API implementation guide | 15 December 2026
Generated from the running backend OpenAPI contract. Base URL: http://127.0.0.1:8000/api/v1
Coverage: 140 operations across 17 API groups. Last automated suite: 213 passed, 1 warning.
Examples show structure, not live credentials or IDs. Replace angle-bracket placeholders. Optional fields may be omitted. Follow validation constraints in /docs.

# ACCESS AND FRONTEND MENU
Backend checks MFA-authenticated sessions, tenant, active subscription, module entitlement, multi-role permission, and data scope on each request. Frontend visibility does not replace API authorization.
/auth/me gives identity and roles. /subscriptions/me/modules gives current business entitlements. There is no ordinary-user effective-permissions API yet, so exact custom-role button visibility cannot be fully derived; handle 403 as authoritative.
Menu: HR -> employee directory, organization, attendance, leave, holidays, payroll. Resources -> inventory, Employee/Team allocation, availability. Super Admin area -> tenants/plans/renewals. Company Settings -> roles, policies, sessions, profile, audit. Other sidebar business modules are not integrated.
Project allocation is outside Resources scope. The in-memory backend uses one worker and resets on restart.

# MAIN WORKFLOWS
## Authentication
1. POST /auth/login with email/password
2. If enrollment needed: POST /auth/mfa/enroll with challenge_id
3. POST /auth/mfa/verify with challenge_id and TOTP code
4. Keep issued access/refresh tokens in volatile memory; call /auth/me
5. Refresh rotates tokens; logout revokes the current session

## Super Admin company onboarding
1. Register module IDs and create subscription plan
2. POST /companies creates inactive company and invited admin
3. POST /companies/{company_id}/activate sends private invitation mail
4. Invitee POST /auth/password/setup, then login and mandatory MFA

## Employee login onboarding
1. POST /employees creates HR profile
2. POST /employees/{employee_id}/mailbox-verification
3. POST /hr/mailbox-verification/confirm with private token
4. POST /settings/employee-accounts with verified email and role_ids
5. Invitee completes password setup, login and MFA

## HR
1. Configure attendance policy; employee check-in/out; assigned manager review
2. Employee leave request; assigned manager decision; pending-only cancellation
3. Create salary structure; calculate payroll run; submit; separate approval and finalization; finalized payslip

## Resources
1. POST /resources to register asset
2. GET /resources and /availability for inventory
3. POST /resources/{resource_id}/allocations to Employee or Team
4. POST /allocations/{allocation_id}/transfer, /reallocate, or /return
5. GET /employees/{employee_id}/resources for active Employee allocations

# MODULE: AUTHENTICATION
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## POST /api/v1/auth/login
Purpose: Login
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: LoginRequest | application/json
Required fields: email, password
JSON request example:
    {
      "email": "user@example.com",
      "password": "<enter privately>"
    }
Expected success HTTP: 200
Declared response model: LoginResponse
JSON success shape:
    {
      "next_step": "mfa_enrollment",
      "challenge_id": "<uuid>",
      "access_token": "<string>",
      "refresh_token": "<string>",
      "token_type": "<string>",
      "expires_in": 1
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/auth/mfa/enroll
Purpose: Enroll Mfa
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: MFAEnrollmentRequest | application/json
Required fields: challenge_id
JSON request example:
    {
      "challenge_id": "<uuid>"
    }
Expected success HTTP: 200
Declared response model: MFAEnrollmentResponse
JSON success shape:
    {
      "challenge_id": "<uuid>",
      "provisioning_uri": "<string>"
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/auth/mfa/verify
Purpose: Verify Mfa
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: MFAVerificationRequest | application/json
Required fields: challenge_id, code
JSON request example:
    {
      "challenge_id": "<uuid>",
      "code": "<string>"
    }
Expected success HTTP: 200
Declared response model: LoginResponse
JSON success shape:
    {
      "next_step": "mfa_enrollment",
      "challenge_id": "<uuid>",
      "access_token": "<string>",
      "refresh_token": "<string>",
      "token_type": "<string>",
      "expires_in": 1
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/auth/refresh
Purpose: Refresh
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: RefreshRequest | application/json
Required fields: session_id, user_id, refresh_token
JSON request example:
    {
      "session_id": "<uuid>",
      "user_id": "<uuid>",
      "tenant_id": "<uuid>",
      "refresh_token": "<enter privately>"
    }
Expected success HTTP: 200
Declared response model: LoginResponse
JSON success shape:
    {
      "next_step": "mfa_enrollment",
      "challenge_id": "<uuid>",
      "access_token": "<string>",
      "refresh_token": "<string>",
      "token_type": "<string>",
      "expires_in": 1
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/auth/me
Purpose: Get Profile
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/auth/logout
Purpose: Logout
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/auth/logout-all
Purpose: Logout All
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/auth/password/setup
Purpose: Setup Password
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: PasswordSetupRequest | application/json
Required fields: token, password
JSON request example:
    {
      "token": "<enter privately>",
      "password": "<enter privately>"
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/auth/password/forgot
Purpose: Forgot Password
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: ForgotPasswordRequest | application/json
Required fields: email
JSON request example:
    {
      "email": "user@example.com"
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/auth/password/reset
Purpose: Reset Password
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: ResetPasswordRequest | application/json
Required fields: token, password
JSON request example:
    {
      "token": "<enter privately>",
      "password": "<enter privately>"
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/auth/password/change
Purpose: Change Password
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: ChangePasswordRequest | application/json
Required fields: current_password, new_password
JSON request example:
    {
      "current_password": "<enter privately>",
      "new_password": "<enter privately>"
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: COMPANIES
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## POST /api/v1/companies
Purpose: Register Company
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: CompanyRegistration | application/json
Required fields: name, email, phone, address, country, admin, subscription
JSON request example:
    {
      "name": "<string>",
      "email": "user@example.com",
      "phone": "<string>",
      "address": "<string>",
      "country": "<string>",
      "gst_number": "<string>",
      "admin": {
        "name": "<string>",
        "email": "user@example.com"
      },
      "subscription": {
        "plan_id": "<uuid>",
        "start_date": "2026-12-15",
        "expiry_date": "2026-12-15"
      }
    }
Expected success HTTP: 201
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/companies
Purpose: List Companies
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: search [query; optional; string / null]; status [query; optional; CompanyStatus / null]; plan_id [query; optional; uuid / null]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/companies/{company_id}
Purpose: Get Company
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: company_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/companies/{company_id}
Purpose: Update Company
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: company_id [path; required; uuid]
Request body: CompanyUpdate | application/json
Required fields: none
JSON request example:
    {
      "name": "<string>",
      "email": "user@example.com",
      "phone": "<string>",
      "address": "<string>",
      "country": "<string>",
      "gst_number": "<string>"
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/companies/{company_id}
Purpose: Delete Company
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: company_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PUT /api/v1/companies/{company_id}/subscription
Purpose: Assign Subscription
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: company_id [path; required; uuid]
Request body: AssignmentInput | application/json
Required fields: plan_id, start_date, expiry_date
JSON request example:
    {
      "plan_id": "<uuid>",
      "start_date": "2026-12-15",
      "expiry_date": "2026-12-15"
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/companies/{company_id}/activate
Purpose: Activate Company
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: company_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/companies/{company_id}/deactivate
Purpose: Deactivate Company
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: company_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/companies/{company_id}/invitation/resend
Purpose: Resend Invitation
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: company_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PUT /api/v1/companies/{company_id}/logo
Purpose: Upload Company Logo
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: company_id [path; required; uuid]
Request body: binary | image/png
Request example: binary payload using image/png; do not JSON encode it.
Expected success HTTP: 204
Success response: no body
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/companies/{company_id}/logo
Purpose: Get Company Logo
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: company_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Success response: runtime JSON shape is not declared in OpenAPI. Use the route response or Swagger Try It Out; do not assume a generated type.
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/companies/{company_id}/logo
Purpose: Remove Company Logo
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: company_id [path; required; uuid]
Request body: none
Expected success HTTP: 204
Success response: no body
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: SUBSCRIPTION ENTITLEMENTS
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/subscriptions/me/modules
Purpose: List Company Modules
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: SUBSCRIPTION PLANS
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/subscription-plans
Purpose: List Subscription Plans
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/subscription-plans
Purpose: Create Subscription Plan
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: PlanCreate | application/json
Required fields: name
JSON request example:
    {
      "name": "<string>",
      "price": 0.0,
      "billing_cycle": "<string>",
      "module_ids": [
        "<uuid>"
      ]
    }
Expected success HTTP: 201
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/subscription-plans/{plan_id}
Purpose: Update Subscription Plan
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: plan_id [path; required; uuid]
Request body: PlanUpdate | application/json
Required fields: none
JSON request example:
    {
      "name": "<string>",
      "price": 0.0,
      "billing_cycle": "<string>",
      "module_ids": [
        "<uuid>"
      ]
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: MODULE REGISTRY
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/module-registry
Purpose: List Registered Modules
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/module-registry
Purpose: Register Module
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: ModuleCreate | application/json
Required fields: code, name
JSON request example:
    {
      "code": "<string>",
      "name": "<string>"
    }
Expected success HTTP: 201
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: SUBSCRIPTION REPORTING
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/subscriptions/me
Purpose: Subscription Summary
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/subscriptions/me/usage
Purpose: Subscription Usage
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/subscriptions/me/billing-history
Purpose: Billing History
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/subscriptions/me/renewal-requests
Purpose: Submit Renewal
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 201
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/subscriptions/me/renewal-requests
Purpose: List Company Renewals
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: status [query; optional; string / null]; offset [query; optional; integer]; limit [query; optional; integer]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/subscriptions/me/renewal-requests/{request_id}
Purpose: Get Company Renewal
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: request_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/subscriptions/renewal-requests
Purpose: List Renewals
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: tenant_id [query; optional; uuid / null]; status [query; optional; string / null]; offset [query; optional; integer]; limit [query; optional; integer]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/subscriptions/renewal-requests/{request_id}
Purpose: Get Renewal
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: request_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/subscriptions/renewal-requests/{request_id}/approve
Purpose: Approve Renewal
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: request_id [path; required; uuid]
Request body: ApprovalInput | application/json
Required fields: start_date, expiry_date
JSON request example:
    {
      "start_date": "2026-12-15",
      "expiry_date": "2026-12-15"
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/subscriptions/renewal-requests/{request_id}/reject
Purpose: Reject Renewal
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: request_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: SETTINGS
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/settings/roles
Purpose: List Roles
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/settings/roles
Purpose: Create Role
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: RoleName | application/json
Required fields: name
JSON request example:
    {
      "name": "<string>"
    }
Expected success HTTP: 201
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/settings/permissions
Purpose: List Permissions
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/settings/roles/{role_id}
Purpose: Get Role
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: role_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/settings/roles/{role_id}
Purpose: Rename Role
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: role_id [path; required; uuid]
Request body: RoleName | application/json
Required fields: name
JSON request example:
    {
      "name": "<string>"
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/settings/roles/{role_id}
Purpose: Delete Role
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: role_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/settings/roles/{role_id}/permissions
Purpose: List Role Grants
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: role_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PUT /api/v1/settings/roles/{role_id}/permissions
Purpose: Replace Role Grants
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: role_id [path; required; uuid]
Request body: GrantReplacement | application/json
Required fields: grants
JSON request example:
    {
      "grants": [
        {
          "permission_id": "<uuid>",
          "scope": "own"
        }
      ]
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/settings/tenants/{tenant_id}/roles
Purpose: List Tenant Roles For Platform
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: tenant_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/settings/employee-accounts
Purpose: Create Employee Account
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: EmployeeOnboarding | application/json
Required fields: name, employee_id, email, role_ids
JSON request example:
    {
      "name": "<string>",
      "employee_id": "<uuid>",
      "email": "user@example.com",
      "role_ids": [
        "<uuid>"
      ]
    }
Expected success HTTP: 201
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/settings/employee-accounts/{employee_id}/reactivate
Purpose: Reactivate Employee Account
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PUT /api/v1/settings/users/{user_id}/role
Purpose: Assign User Role
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: user_id [path; required; uuid]
Request body: RoleAssignment | application/json
Required fields: none
JSON request example:
    {
      "role_id": "<uuid>",
      "role_ids": [
        "<uuid>"
      ]
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PUT /api/v1/settings/tenants/{tenant_id}/users/{user_id}/role
Purpose: Assign Company Admin
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: tenant_id [path; required; uuid]; user_id [path; required; uuid]
Request body: RoleAssignment | application/json
Required fields: none
JSON request example:
    {
      "role_id": "<uuid>",
      "role_ids": [
        "<uuid>"
      ]
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PUT /api/v1/settings/users/{user_id}/role-assignment-authority
Purpose: Set Role Assignment Authority
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: user_id [path; required; uuid]
Request body: DelegationInput | application/json
Required fields: enabled
JSON request example:
    {
      "enabled": true
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PUT /api/v1/settings/users/{user_id}/employee-onboarding-authority
Purpose: Set Employee Onboarding Authority
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: user_id [path; required; uuid]
Request body: DelegationInput | application/json
Required fields: enabled
JSON request example:
    {
      "enabled": true
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: SECURITY AND SESSIONS
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/settings/security-policy
Purpose: Get Security Policy
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/settings/security-policy
Purpose: Update Security Policy
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: SecurityPolicyPatch | application/json
Required fields: none
JSON request example:
    {
      "password_min_length": 1,
      "session_idle_minutes": 1,
      "session_max_hours": 1
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/auth/sessions
Purpose: List Personal Sessions
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: limit [query; optional; integer]; offset [query; optional; integer]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/auth/sessions/{session_id}
Purpose: Revoke Personal Session
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: session_id [path; required; uuid]
Request body: none
Expected success HTTP: 204
Success response: no body
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/settings/sessions
Purpose: List Company Sessions
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: limit [query; optional; integer]; offset [query; optional; integer]; user_id [query; optional; uuid / null]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/settings/sessions/{session_id}
Purpose: Revoke Company Session
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: session_id [path; required; uuid]
Request body: none
Expected success HTTP: 204
Success response: no body
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: AUDIT
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/audit/events
Purpose: List Events
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: actor_id [query; optional; uuid / null]; tenant_id [query; optional; uuid / null]; module [query; optional; string / null]; feature [query; optional; string / null]; action [query; optional; string / null]; resource_type [query; optional; string / null]; resource_id [query; optional; uuid / null]; outcome [query; optional; string / null]; visibility [query; optional; string / null]; start_at [query; optional; date-time / null]; end_at [query; optional; date-time / null]; sort [query; optional; string]; offset [query; optional; integer]; limit [query; optional; integer]
Request body: none
Expected success HTTP: 200
Declared response model: AuditPage
JSON success shape:
    {
      "success": true,
      "data": [
        {
          "id": "<uuid>",
          "actor_id": "<uuid>",
          "tenant_id": "<uuid>",
          "module": "<string>",
          "feature": "<string>",
          "action": "<string>",
          "resource_type": "<string>",
          "resource_id": "<uuid>",
          "outcome": "success",
          "created_at": "2026-12-15T09:00:00Z",
          "metadata": {}
        }
      ],
      "total": 1,
      "limit": 1,
      "offset": 1
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: HR EMPLOYEES
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/employees
Purpose: List Employees
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: search [query; optional; string / null]; departmentId [query; optional; uuid / null]; employmentStatus [query; optional; EmploymentStatus / null]; page [query; optional; integer]; limit [query; optional; integer]; employmentType [query; optional; string / null]; designation [query; optional; string / null]; joiningFrom [query; optional; date / null]; joiningTo [query; optional; date / null]; sortBy [query; optional; string]; sortOrder [query; optional; string]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_HRPage_EmployeeRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "items": [
          {
            "employeeCode": "<string>",
            "firstName": "<string>",
            "lastName": "<string>",
            "email": "user@example.com"
          }
        ],
        "total": 1,
        "page": 1,
        "limit": 1,
        "pages": 1
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/employees
Purpose: Create Employee
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: EmployeeCreate | application/json
Required fields: employeeCode, firstName, lastName, email
JSON request example:
    {
      "employeeCode": "<string>",
      "firstName": "<string>",
      "lastName": "<string>",
      "email": "user@example.com",
      "phone": "<string>",
      "designation": "<string>",
      "departmentId": "<uuid>",
      "reportingManagerId": "<uuid>",
      "employmentStatus": "Active",
      "employmentType": "<string>",
      "joiningDate": "2026-12-15",
      "address": "<string>",
      "notes": "<string>"
    }
Expected success HTTP: 201
Declared response model: HRResponse_EmployeeRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeCode": "<string>",
        "firstName": "<string>",
        "lastName": "<string>",
        "email": "user@example.com"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/employees/{employee_id}
Purpose: Get Employee
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_EmployeeRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeCode": "<string>",
        "firstName": "<string>",
        "lastName": "<string>",
        "email": "user@example.com"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/employees/{employee_id}
Purpose: Update Employee
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]
Request body: EmployeeUpdate | application/json
Required fields: none
JSON request example:
    {
      "employeeCode": "<string>",
      "firstName": "<string>",
      "lastName": "<string>",
      "email": "user@example.com",
      "phone": "<string>",
      "designation": "<string>",
      "departmentId": "<uuid>",
      "reportingManagerId": "<uuid>",
      "employmentStatus": "Active",
      "employmentType": "<string>",
      "joiningDate": "2026-12-15",
      "address": "<string>",
      "notes": "<string>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_EmployeeRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeCode": "<string>",
        "firstName": "<string>",
        "lastName": "<string>",
        "email": "user@example.com"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/employees/{employee_id}
Purpose: Archive Employee
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_EmployeeRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeCode": "<string>",
        "firstName": "<string>",
        "lastName": "<string>",
        "email": "user@example.com"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/employees/{employee_id}/resources
Purpose: Get Employee Resources
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_list_AllocationRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": [
        {
          "resourceId": "<uuid>",
          "assigneeType": "Employee",
          "assigneeId": "<uuid>"
        }
      ]
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/employees/{employee_id}/status
Purpose: Set Employee Status
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]
Request body: StatusChange | application/json
Required fields: employmentStatus
JSON request example:
    {
      "employmentStatus": "Active",
      "reason": "<string>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_EmployeeRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeCode": "<string>",
        "firstName": "<string>",
        "lastName": "<string>",
        "email": "user@example.com"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/employees/{employee_id}/department
Purpose: Change Employee Departmentid
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]
Request body: DepartmentAssignment | application/json
Required fields: departmentId
JSON request example:
    {
      "departmentId": "<uuid>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_EmployeeRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeCode": "<string>",
        "firstName": "<string>",
        "lastName": "<string>",
        "email": "user@example.com"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/employees/{employee_id}/reporting-manager
Purpose: Change Employee Reportingmanagerid
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]
Request body: ManagerAssignment | application/json
Required fields: reportingManagerId
JSON request example:
    {
      "reportingManagerId": "<uuid>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_EmployeeRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeCode": "<string>",
        "firstName": "<string>",
        "lastName": "<string>",
        "email": "user@example.com"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/employees/{employee_id}/designation
Purpose: Change Employee Designation
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]
Request body: DesignationUpdate | application/json
Required fields: designation
JSON request example:
    {
      "designation": "<string>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_EmployeeRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeCode": "<string>",
        "firstName": "<string>",
        "lastName": "<string>",
        "email": "user@example.com"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: HR DEPARTMENTS AND TEAMS
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/departments
Purpose: List Departments
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_list_DepartmentRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": [
        {
          "name": "<string>"
        }
      ]
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/departments
Purpose: Create Department
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: DepartmentCreate | application/json
Required fields: name
JSON request example:
    {
      "name": "<string>",
      "code": "<string>",
      "description": "<string>",
      "managerId": "<uuid>"
    }
Expected success HTTP: 201
Declared response model: HRResponse_DepartmentRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/departments/{department_id}
Purpose: Get Department
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: department_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_DepartmentRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/departments/{department_id}
Purpose: Update Department
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: department_id [path; required; uuid]
Request body: DepartmentUpdate | application/json
Required fields: none
JSON request example:
    {
      "name": "<string>",
      "code": "<string>",
      "description": "<string>",
      "managerId": "<uuid>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_DepartmentRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/departments/{department_id}
Purpose: Archive Department
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: department_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_DepartmentRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/departments/{department_id}/manager
Purpose: Set Department Manager
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: department_id [path; required; uuid]
Request body: DepartmentManagerAssignment | application/json
Required fields: managerId
JSON request example:
    {
      "managerId": "<uuid>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_DepartmentRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/departments/{department_id}/teams
Purpose: Department Teams
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: department_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_list_TeamRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": [
        {
          "name": "<string>",
          "departmentId": "<uuid>"
        }
      ]
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/teams
Purpose: List Teams
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: departmentId [query; optional; uuid / null]; status [query; optional; string / null]; search [query; optional; string / null]; page [query; optional; integer]; limit [query; optional; integer]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_HRPage_TeamRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "items": [
          {
            "name": "<string>",
            "departmentId": "<uuid>"
          }
        ],
        "total": 1,
        "page": 1,
        "limit": 1,
        "pages": 1
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/teams
Purpose: Create Team
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: TeamCreate | application/json
Required fields: name, departmentId
JSON request example:
    {
      "name": "<string>",
      "departmentId": "<uuid>",
      "code": "<string>",
      "description": "<string>",
      "managerId": "<uuid>",
      "status": "<string>"
    }
Expected success HTTP: 201
Declared response model: HRResponse_TeamRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>",
        "departmentId": "<uuid>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/teams/{team_id}
Purpose: Get Team
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: team_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_TeamRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>",
        "departmentId": "<uuid>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/teams/{team_id}
Purpose: Update Team
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: team_id [path; required; uuid]
Request body: TeamUpdate | application/json
Required fields: none
JSON request example:
    {
      "name": "<string>",
      "code": "<string>",
      "description": "<string>",
      "managerId": "<uuid>",
      "status": "<string>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_TeamRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>",
        "departmentId": "<uuid>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/teams/{team_id}
Purpose: Archive Team
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: team_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_TeamRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>",
        "departmentId": "<uuid>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/departments/{department_id}/employees
Purpose: Department Employees
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: department_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_list_EmployeeRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": [
        {
          "employeeCode": "<string>",
          "firstName": "<string>",
          "lastName": "<string>",
          "email": "user@example.com"
        }
      ]
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/teams/{team_id}/employees
Purpose: Team Employees
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: team_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_list_EmployeeRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": [
        {
          "employeeCode": "<string>",
          "firstName": "<string>",
          "lastName": "<string>",
          "email": "user@example.com"
        }
      ]
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/teams/{team_id}/employees
Purpose: Assign Team Employees
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: team_id [path; required; uuid]
Request body: EmployeeIds | application/json
Required fields: employeeIds
JSON request example:
    {
      "employeeIds": [
        "<uuid>"
      ]
    }
Expected success HTTP: 200
Declared response model: HRResponse_list_EmployeeRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": [
        {
          "employeeCode": "<string>",
          "firstName": "<string>",
          "lastName": "<string>",
          "email": "user@example.com"
        }
      ]
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/teams/{team_id}/employees/{employee_id}
Purpose: Remove Team Employee
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: team_id [path; required; uuid]; employee_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_dict_str__bool__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {}
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: HR MAILBOX VERIFICATION
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## POST /api/v1/employees/{employee_id}/mailbox-verification
Purpose: Send Mailbox Verification
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]
Request body: none
Expected success HTTP: 202
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/employees/{employee_id}/mailbox-verification
Purpose: Withdraw Mailbox Verification
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/hr/mailbox-verification/confirm
Purpose: Confirm Mailbox Verification
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: MailboxConfirmation | application/json
Required fields: token
JSON request example:
    {
      "token": "<enter privately>"
    }
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: HR ATTENDANCE
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/attendance/policy
Purpose: Get Attendance Policy
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_Union_AttendancePolicy__NoneType__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "timezone": "<string>",
        "workingDays": [
          1
        ],
        "officeStart": "<string>",
        "officeEnd": "<string>",
        "lateGraceMinutes": 0.0,
        "fullDayMinutes": 1,
        "halfDayMinutes": 1
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PUT /api/v1/attendance/policy
Purpose: Update Attendance Policy
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: AttendancePolicy | application/json
Required fields: timezone, workingDays, officeStart, officeEnd, lateGraceMinutes, fullDayMinutes, halfDayMinutes
JSON request example:
    {
      "timezone": "<string>",
      "workingDays": [
        1
      ],
      "officeStart": "<string>",
      "officeEnd": "<string>",
      "lateGraceMinutes": 0.0,
      "fullDayMinutes": 1,
      "halfDayMinutes": 1
    }
Expected success HTTP: 200
Declared response model: HRResponse_AttendancePolicy_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "timezone": "<string>",
        "workingDays": [
          1
        ],
        "officeStart": "<string>",
        "officeEnd": "<string>",
        "lateGraceMinutes": 0.0,
        "fullDayMinutes": 1,
        "halfDayMinutes": 1
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/attendance/pending-approval
Purpose: List Pending Attendance
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employeeId [query; optional; uuid / null]; page [query; optional; integer]; limit [query; optional; integer]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_HRPage_AttendanceRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "items": [
          {
            "employeeId": "<uuid>",
            "workDate": "2026-12-15"
          }
        ],
        "total": 1,
        "page": 1,
        "limit": 1,
        "pages": 1
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/attendance
Purpose: List Attendance
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employeeId [query; optional; uuid / null]; fromDate [query; optional; date / null]; toDate [query; optional; date / null]; page [query; optional; integer]; limit [query; optional; integer]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_HRPage_AttendanceRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "items": [
          {
            "employeeId": "<uuid>",
            "workDate": "2026-12-15"
          }
        ],
        "total": 1,
        "page": 1,
        "limit": 1,
        "pages": 1
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/attendance/check-in
Purpose: Attendance Check In
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: AttendanceCheckIn | application/json
Required fields: employeeId
JSON request example:
    {
      "employeeId": "<uuid>",
      "occurredAt": "2026-12-15T09:00:00Z"
    }
Expected success HTTP: 201
Declared response model: HRResponse_AttendanceRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "workDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/attendance/check-out
Purpose: Attendance Check Out
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: AttendanceCheckOut | application/json
Required fields: employeeId
JSON request example:
    {
      "employeeId": "<uuid>",
      "occurredAt": "2026-12-15T09:00:00Z",
      "unpaidBreaks": [
        {
          "startAt": "2026-12-15T09:00:00Z",
          "endAt": "2026-12-15T09:00:00Z"
        }
      ]
    }
Expected success HTTP: 200
Declared response model: HRResponse_AttendanceRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "workDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/attendance/monthly-summary
Purpose: Attendance Monthly Summary
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employeeId [query; required; uuid]; year [query; required; integer]; month [query; required; integer]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_dict_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {}
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/attendance/reports
Purpose: Attendance Reports
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employeeId [query; optional; uuid / null]; fromDate [query; optional; date / null]; toDate [query; optional; date / null]; page [query; optional; integer]; limit [query; optional; integer]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_dict_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {}
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/attendance/{attendance_id}
Purpose: Get Attendance
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: attendance_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_AttendanceRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "workDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/attendance/{attendance_id}/decision
Purpose: Decide Attendance
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: attendance_id [path; required; uuid]
Request body: AttendanceDecision | application/json
Required fields: decision
JSON request example:
    {
      "decision": "approve",
      "reason": "<string>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_AttendanceRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "workDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/attendance/{attendance_id}/correction-request
Purpose: Request Attendance Correction
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: attendance_id [path; required; uuid]
Request body: AttendanceCorrectionRequest | application/json
Required fields: reason
JSON request example:
    {
      "requestedCheckInAt": "2026-12-15T09:00:00Z",
      "requestedCheckOutAt": "2026-12-15T09:00:00Z",
      "reason": "<string>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_AttendanceRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "workDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/attendance/{attendance_id}/approve-correction
Purpose: Decide Attendance Correction
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: attendance_id [path; required; uuid]
Request body: AttendanceCorrectionDecision | application/json
Required fields: decision
JSON request example:
    {
      "decision": "approve",
      "reason": "<string>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_AttendanceRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "workDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: HR LEAVE AND HOLIDAYS
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/leaves
Purpose: List Leaves
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employeeId [query; optional; uuid / null]; statusFilter [query; optional; LeaveStatus / null]; fromDate [query; optional; date / null]; toDate [query; optional; date / null]; page [query; optional; integer]; limit [query; optional; integer]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_HRPage_LeaveRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "items": [
          {
            "employeeId": "<uuid>",
            "leaveType": "<string>",
            "startDate": "2026-12-15",
            "endDate": "2026-12-15"
          }
        ],
        "total": 1,
        "page": 1,
        "limit": 1,
        "pages": 1
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/leaves
Purpose: Create Leave
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: LeaveCreate | application/json
Required fields: employeeId, leaveType, startDate, endDate
JSON request example:
    {
      "employeeId": "<uuid>",
      "leaveType": "<string>",
      "startDate": "2026-12-15",
      "endDate": "2026-12-15",
      "reason": "<string>"
    }
Expected success HTTP: 201
Declared response model: HRResponse_LeaveRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "leaveType": "<string>",
        "startDate": "2026-12-15",
        "endDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/leaves/balance/{employee_id}
Purpose: Leave Balance
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employee_id [path; required; uuid]; leaveType [query; required; string]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_LeaveBalance_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "leaveType": "<string>",
        "usedDays": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/leaves/reports
Purpose: Leave Reports
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: year [query; optional; integer / null]; employeeId [query; optional; uuid / null]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_dict_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {}
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/leaves/{leave_id}
Purpose: Get Leave
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: leave_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_LeaveRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "leaveType": "<string>",
        "startDate": "2026-12-15",
        "endDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/leaves/{leave_id}/approve
Purpose: Approve Leave
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: leave_id [path; required; uuid]
Request body: LeaveDecision | application/json
Required fields: none
JSON request example:
    {
      "reason": "<string>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_LeaveRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "leaveType": "<string>",
        "startDate": "2026-12-15",
        "endDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/leaves/{leave_id}/reject
Purpose: Reject Leave
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: leave_id [path; required; uuid]
Request body: LeaveDecision | application/json
Required fields: none
JSON request example:
    {
      "reason": "<string>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_LeaveRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "leaveType": "<string>",
        "startDate": "2026-12-15",
        "endDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/leaves/{leave_id}/cancel
Purpose: Cancel Leave
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: leave_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_LeaveRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "leaveType": "<string>",
        "startDate": "2026-12-15",
        "endDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/holiday-calendar
Purpose: List Holidays
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: year [query; optional; integer / null]; departmentId [query; optional; uuid / null]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_list_HolidayRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": [
        {
          "name": "<string>",
          "holidayDate": "2026-12-15"
        }
      ]
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/holiday-calendar
Purpose: Create Holiday
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: HolidayCreate | application/json
Required fields: name, holidayDate
JSON request example:
    {
      "name": "<string>",
      "holidayDate": "2026-12-15",
      "description": "<string>",
      "departmentId": "<uuid>"
    }
Expected success HTTP: 201
Declared response model: HRResponse_HolidayRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>",
        "holidayDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/holiday-calendar/{holiday_id}
Purpose: Update Holiday
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: holiday_id [path; required; uuid]
Request body: HolidayUpdate | application/json
Required fields: none
JSON request example:
    {
      "name": "<string>",
      "holidayDate": "2026-12-15",
      "description": "<string>",
      "departmentId": "<uuid>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_HolidayRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>",
        "holidayDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/holiday-calendar/{holiday_id}
Purpose: Delete Holiday
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: holiday_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_HolidayRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "name": "<string>",
        "holidayDate": "2026-12-15"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: HR PAYROLL
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/payroll/salary-structures
Purpose: List Salary Structures
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: employeeId [query; optional; uuid / null]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_list_SalaryStructureRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": [
        {
          "employeeId": "<uuid>",
          "currency": "<string>",
          "effectiveFrom": "2026-12-15",
          "components": [
            {
              "name": "<string>",
              "kind": "<string>",
              "amount": "<string>"
            }
          ]
        }
      ]
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/payroll/salary-structures
Purpose: Create Salary Structure
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: SalaryStructureCreate | application/json
Required fields: employeeId, currency, effectiveFrom, components
JSON request example:
    {
      "employeeId": "<uuid>",
      "currency": "<string>",
      "effectiveFrom": "2026-12-15",
      "components": [
        {
          "name": "<string>",
          "kind": "<string>",
          "amount": 0.0
        }
      ]
    }
Expected success HTTP: 201
Declared response model: HRResponse_SalaryStructureRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "currency": "<string>",
        "effectiveFrom": "2026-12-15",
        "components": [
          {
            "name": "<string>",
            "kind": "<string>",
            "amount": "<string>"
          }
        ]
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/payroll/salary-structures/{structure_id}
Purpose: Update Salary Structure
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: structure_id [path; required; uuid]
Request body: SalaryStructureCreate | application/json
Required fields: employeeId, currency, effectiveFrom, components
JSON request example:
    {
      "employeeId": "<uuid>",
      "currency": "<string>",
      "effectiveFrom": "2026-12-15",
      "components": [
        {
          "name": "<string>",
          "kind": "<string>",
          "amount": 0.0
        }
      ]
    }
Expected success HTTP: 200
Declared response model: HRResponse_SalaryStructureRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "currency": "<string>",
        "effectiveFrom": "2026-12-15",
        "components": [
          {
            "name": "<string>",
            "kind": "<string>",
            "amount": "<string>"
          }
        ]
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/payroll/run
Purpose: Run Payroll
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: PayrollRunRequest | application/json
Required fields: periodYear, periodMonth
JSON request example:
    {
      "periodYear": 2000.0,
      "periodMonth": 1.0,
      "employeeIds": [
        "<uuid>"
      ],
      "idempotencyKey": "<string>"
    }
Expected success HTTP: 201
Declared response model: HRResponse_PayrollRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "periodYear": 1,
        "periodMonth": 1,
        "lines": [
          {
            "employeeId": "<uuid>",
            "employeeName": "<string>",
            "salaryStructureId": "<uuid>",
            "currency": "<string>",
            "earnings": [
              {
                "name": "<nested value>",
                "kind": "<nested value>",
                "amount": "<nested value>"
              }
            ],
            "deductions": [
              {
                "name": "<nested value>",
                "kind": "<nested value>",
                "amount": "<nested value>"
              }
            ],
            "grossPay": "<string>",
            "totalDeductions": "<string>",
            "netPay": "<string>"
          }
        ],
        "totalGrossPay": "<string>",
        "totalDeductions": "<string>",
        "totalNetPay": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/payroll/{payroll_id}/submit-approval
Purpose: Submit Payroll For Approval
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: payroll_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_PayrollRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "periodYear": 1,
        "periodMonth": 1,
        "lines": [
          {
            "employeeId": "<uuid>",
            "employeeName": "<string>",
            "salaryStructureId": "<uuid>",
            "currency": "<string>",
            "earnings": [
              {
                "name": "<nested value>",
                "kind": "<nested value>",
                "amount": "<nested value>"
              }
            ],
            "deductions": [
              {
                "name": "<nested value>",
                "kind": "<nested value>",
                "amount": "<nested value>"
              }
            ],
            "grossPay": "<string>",
            "totalDeductions": "<string>",
            "netPay": "<string>"
          }
        ],
        "totalGrossPay": "<string>",
        "totalDeductions": "<string>",
        "totalNetPay": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/payroll/{payroll_id}/approve
Purpose: Approve Payroll
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: payroll_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_PayrollRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "periodYear": 1,
        "periodMonth": 1,
        "lines": [
          {
            "employeeId": "<uuid>",
            "employeeName": "<string>",
            "salaryStructureId": "<uuid>",
            "currency": "<string>",
            "earnings": [
              {
                "name": "<nested value>",
                "kind": "<nested value>",
                "amount": "<nested value>"
              }
            ],
            "deductions": [
              {
                "name": "<nested value>",
                "kind": "<nested value>",
                "amount": "<nested value>"
              }
            ],
            "grossPay": "<string>",
            "totalDeductions": "<string>",
            "netPay": "<string>"
          }
        ],
        "totalGrossPay": "<string>",
        "totalDeductions": "<string>",
        "totalNetPay": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/payroll/{payroll_id}/reject
Purpose: Reject Payroll
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: payroll_id [path; required; uuid]
Request body: PayrollRejection | application/json
Required fields: reason
JSON request example:
    {
      "reason": "<string>"
    }
Expected success HTTP: 200
Declared response model: HRResponse_PayrollRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "periodYear": 1,
        "periodMonth": 1,
        "lines": [
          {
            "employeeId": "<uuid>",
            "employeeName": "<string>",
            "salaryStructureId": "<uuid>",
            "currency": "<string>",
            "earnings": [
              {
                "name": "<nested value>",
                "kind": "<nested value>",
                "amount": "<nested value>"
              }
            ],
            "deductions": [
              {
                "name": "<nested value>",
                "kind": "<nested value>",
                "amount": "<nested value>"
              }
            ],
            "grossPay": "<string>",
            "totalDeductions": "<string>",
            "netPay": "<string>"
          }
        ],
        "totalGrossPay": "<string>",
        "totalDeductions": "<string>",
        "totalNetPay": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/payroll/{payroll_id}/finalize
Purpose: Finalize Payroll
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: payroll_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_PayrollRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "periodYear": 1,
        "periodMonth": 1,
        "lines": [
          {
            "employeeId": "<uuid>",
            "employeeName": "<string>",
            "salaryStructureId": "<uuid>",
            "currency": "<string>",
            "earnings": [
              {
                "name": "<nested value>",
                "kind": "<nested value>",
                "amount": "<nested value>"
              }
            ],
            "deductions": [
              {
                "name": "<nested value>",
                "kind": "<nested value>",
                "amount": "<nested value>"
              }
            ],
            "grossPay": "<string>",
            "totalDeductions": "<string>",
            "netPay": "<string>"
          }
        ],
        "totalGrossPay": "<string>",
        "totalDeductions": "<string>",
        "totalNetPay": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/payroll/{payroll_id}/payslip
Purpose: Get Payslip
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: payroll_id [path; required; uuid]; employeeId [query; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_PayrollLine_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "employeeId": "<uuid>",
        "employeeName": "<string>",
        "salaryStructureId": "<uuid>",
        "currency": "<string>",
        "earnings": [
          {
            "name": "<string>",
            "kind": "<string>",
            "amount": "<string>"
          }
        ],
        "deductions": [
          {
            "name": "<string>",
            "kind": "<string>",
            "amount": "<string>"
          }
        ],
        "grossPay": "<string>",
        "totalDeductions": "<string>",
        "netPay": "<string>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/payroll/reports
Purpose: Payroll Reports
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: year [query; optional; integer / null]; month [query; optional; integer / null]; employeeId [query; optional; uuid / null]
Request body: none
Expected success HTTP: 200
Declared response model: HRResponse_list_dict__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": [
        {}
      ]
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: RESOURCES
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/resources
Purpose: List Resources
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: search [query; optional; string / null]; category [query; optional; ResourceCategory / null]; status [query; optional; ResourceStatus / null]; location [query; optional; string / null]; includeArchived [query; optional; boolean]; sortBy [query; optional; string]; sortOrder [query; optional; string]; page [query; optional; integer]; limit [query; optional; integer]
Request body: none
Expected success HTTP: 200
Declared response model: ResourcesResponse_ResourcePage_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "items": [
          {
            "assetTag": "<string>",
            "name": "<string>",
            "category": "Laptop"
          }
        ],
        "total": 1,
        "page": 1,
        "limit": 1,
        "pages": 1
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/resources
Purpose: Create Resource
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: ResourceCreate | application/json
Required fields: assetTag, name, category
JSON request example:
    {
      "assetTag": "<string>",
      "name": "<string>",
      "category": "Laptop",
      "description": "<string>",
      "manufacturer": "<string>",
      "model": "<string>",
      "serialNumber": "<string>",
      "purchaseDate": "2026-12-15",
      "warrantyEndDate": "2026-12-15",
      "purchaseCost": 0.0,
      "currency": "<string>",
      "location": "<string>",
      "notes": "<string>",
      "initialStatus": "Available"
    }
Expected success HTTP: 201
Declared response model: ResourcesResponse_ResourceRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "assetTag": "<string>",
        "name": "<string>",
        "category": "Laptop"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/resources/{resource_id}
Purpose: Get Resource
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: resource_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: ResourcesResponse_ResourceRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "assetTag": "<string>",
        "name": "<string>",
        "category": "Laptop"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/resources/{resource_id}
Purpose: Update Resource
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: resource_id [path; required; uuid]
Request body: ResourceUpdate | application/json
Required fields: none
JSON request example:
    {
      "assetTag": "<string>",
      "name": "<string>",
      "category": "Laptop",
      "description": "<string>",
      "manufacturer": "<string>",
      "model": "<string>",
      "serialNumber": "<string>",
      "purchaseDate": "2026-12-15",
      "warrantyEndDate": "2026-12-15",
      "purchaseCost": 0.0,
      "currency": "<string>",
      "location": "<string>",
      "notes": "<string>"
    }
Expected success HTTP: 200
Declared response model: ResourcesResponse_ResourceRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "assetTag": "<string>",
        "name": "<string>",
        "category": "Laptop"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## DELETE /api/v1/resources/{resource_id}
Purpose: Archive Resource
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: resource_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: ResourcesResponse_ResourceRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "assetTag": "<string>",
        "name": "<string>",
        "category": "Laptop"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/resources/{resource_id}/availability
Purpose: Check Availability
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: resource_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: ResourcesResponse_ResourceAvailability_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "resourceId": "<uuid>",
        "status": "Available",
        "isAvailable": true
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## PATCH /api/v1/resources/{resource_id}/availability
Purpose: Update Availability
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: resource_id [path; required; uuid]
Request body: ResourceStatusUpdate | application/json
Required fields: status
JSON request example:
    {
      "status": "Available",
      "reason": "<string>"
    }
Expected success HTTP: 200
Declared response model: ResourcesResponse_ResourceAvailability_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "resourceId": "<uuid>",
        "status": "Available",
        "isAvailable": true
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/resources/{resource_id}/availability/history
Purpose: Availability History
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: resource_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: ResourcesResponse_list_AvailabilityEvent__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": [
        {
          "resourceId": "<uuid>",
          "previousStatus": "Available",
          "status": "Available"
        }
      ]
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/resources/{resource_id}/allocations
Purpose: Issue Resource
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: resource_id [path; required; uuid]
Request body: AllocationIssue | application/json
Required fields: assigneeType, assigneeId
JSON request example:
    {
      "assigneeType": "Employee",
      "assigneeId": "<uuid>",
      "issuedAt": "2026-12-15T09:00:00Z",
      "expectedReturnAt": "2026-12-15T09:00:00Z",
      "notes": "<string>"
    }
Expected success HTTP: 201
Declared response model: ResourcesResponse_AllocationRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "resourceId": "<uuid>",
        "assigneeType": "Employee",
        "assigneeId": "<uuid>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/resources/{resource_id}/allocations
Purpose: Resource Allocation History
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: resource_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: ResourcesResponse_list_AllocationRecord__
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": [
        {
          "resourceId": "<uuid>",
          "assigneeType": "Employee",
          "assigneeId": "<uuid>"
        }
      ]
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/allocations
Purpose: List Allocations
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: resourceId [query; optional; uuid / null]; assigneeType [query; optional; AssigneeType / null]; assigneeId [query; optional; uuid / null]; status [query; optional; AllocationStatus / null]; sortOrder [query; optional; string]; page [query; optional; integer]; limit [query; optional; integer]
Request body: none
Expected success HTTP: 200
Declared response model: ResourcesResponse_AllocationPage_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "items": [
          {
            "resourceId": "<uuid>",
            "assigneeType": "Employee",
            "assigneeId": "<uuid>"
          }
        ],
        "total": 1,
        "page": 1,
        "limit": 1,
        "pages": 1
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## GET /api/v1/allocations/{allocation_id}
Purpose: Get Allocation
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: allocation_id [path; required; uuid]
Request body: none
Expected success HTTP: 200
Declared response model: ResourcesResponse_AllocationRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "resourceId": "<uuid>",
        "assigneeType": "Employee",
        "assigneeId": "<uuid>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/allocations/{allocation_id}/return
Purpose: Return Resource
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: allocation_id [path; required; uuid]
Request body: AllocationReturn | application/json
Required fields: none
JSON request example:
    {
      "returnedAt": "2026-12-15T09:00:00Z",
      "notes": "<string>"
    }
Expected success HTTP: 200
Declared response model: ResourcesResponse_AllocationRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "resourceId": "<uuid>",
        "assigneeType": "Employee",
        "assigneeId": "<uuid>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/allocations/{allocation_id}/transfer
Purpose: Transfer Resource
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: allocation_id [path; required; uuid]
Request body: AllocationTransfer | application/json
Required fields: assigneeType, assigneeId
JSON request example:
    {
      "assigneeType": "Employee",
      "assigneeId": "<uuid>",
      "transferredAt": "2026-12-15T09:00:00Z",
      "expectedReturnAt": "2026-12-15T09:00:00Z",
      "notes": "<string>"
    }
Expected success HTTP: 200
Declared response model: ResourcesResponse_AllocationRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "resourceId": "<uuid>",
        "assigneeType": "Employee",
        "assigneeId": "<uuid>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

## POST /api/v1/allocations/{allocation_id}/reallocate
Purpose: Reallocate Resource
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: allocation_id [path; required; uuid]
Request body: AllocationIssue | application/json
Required fields: assigneeType, assigneeId
JSON request example:
    {
      "assigneeType": "Employee",
      "assigneeId": "<uuid>",
      "issuedAt": "2026-12-15T09:00:00Z",
      "expectedReturnAt": "2026-12-15T09:00:00Z",
      "notes": "<string>"
    }
Expected success HTTP: 201
Declared response model: ResourcesResponse_AllocationRecord_
JSON success shape:
    {
      "success": true,
      "message": "<string>",
      "data": {
        "resourceId": "<uuid>",
        "assigneeType": "Employee",
        "assigneeId": "<uuid>"
      }
    }
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# MODULE: HEALTH
Flow: use authenticated tenant context unless this is an authentication or health operation. Apply the backend response and error codes shown below.

## GET /api/v1/health
Purpose: Health Check
Headers: Authorization: Bearer <access_token> for protected operations. JSON requests: Content-Type: application/json. Binary upload: use declared media type.
Parameters: none
Request body: none
Expected success HTTP: 200
Declared response model: object
JSON success shape:
    "<string>"
Handle errors: 401 session/authentication; 403 tenant/module/permission/scope; 404 missing or tenant-hidden record; 409 conflict; 422 validation; 429 rate limit where applicable. Do not expose submitted secrets.

# IMPLEMENTATION LIMITS
Auth token/challenge bodies differ from business success envelopes. Company logo uses binary media and 204 responses. Renewal-only sessions cannot refresh or become normal tokens. Existing custom-role permissions can change without new login.
Authenticated live Resources lifecycle is still pending; server health, OpenAPI, unauthenticated denial and automated regression are verified. Allocation event-note visibility for ordinary granted readers remains an open rule.
