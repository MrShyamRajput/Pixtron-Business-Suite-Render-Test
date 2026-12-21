# Pixtron frontend API handoff

Source: running FastAPI OpenAPI contract on 15 December 2026. Use http://127.0.0.1:8000/docs and http://127.0.0.1:8000/openapi.json for constraints and generated client types.

Coverage: 140 operations, 53 named request-body schemas, 35 declared response models. Last full suite: 213 passed, 1 existing warning.

## Backend access model

- Multi-role DRBAC is implemented. Permission and data-scope grants are resolved on each request. Module entitlement, tenant/subscription eligibility, authentication and session validity are also checked server-side.
- GET /api/v1/auth/me returns identity and role codes. GET /api/v1/subscriptions/me/modules returns current module entitlements.
- There is no ordinary-user effective-permissions discovery endpoint. The backend enforces feature rights, but the frontend cannot fully derive custom-role action visibility from these two responses. HTTP 403 remains authoritative. A precise menu/action-rights API needs separate approval.
- All login users require TOTP MFA. Use in-memory token handling in the UI. Refresh rotates credentials. A renewal-only session for an expired subscription has no refresh credential and only limited renewal routes.

## UI mapping

| UI area | Integrated backend |
| --- | --- |
| Login/account | Authentication, MFA, password recovery, personal sessions |
| Super Admin area | Companies/tenants, module registry, plans, subscription assignment and renewal decisions |
| Company settings area | Profile/logo, roles and grants, security policy, company sessions, subscription summary/renewal, audit |
| HR | Employees, departments, teams, mailbox verification, attendance, leave, holidays, payroll |
| Resources / Resources | Asset inventory |
| Resources / Allocation | Employee and Team issue, transfer, reallocate, return and history |
| Resources / Availability | Current state, maintenance/unavailable changes and history |

Other business tabs in the supplied sidebar do not yet have integrated business APIs. Project allocation is not part of Resources.

## Working flows

1. Super Admin: POST /auth/login; if prompted POST /auth/mfa/enroll; then POST /auth/mfa/verify. Use the issued bearer credential for protected calls. GET /auth/me identifies the user.
2. Onboarding: Super Admin POST /module-registry, POST /subscription-plans, POST /companies, then POST /companies/{company_id}/activate. Company starts inactive and activation sends private invitation mail. Invitee POST /auth/password/setup, then common login and MFA.
3. Company navigation: after MFA call GET /subscriptions/me/modules. Display only entitled, implemented business modules. Treat 403 as authoritative for individual actions. Role reassignment revokes sessions; the user must log in again.
4. Employee login: authorized user POST /employees; POST /employees/{employee_id}/mailbox-verification; private token at POST /hr/mailbox-verification/confirm; POST /settings/employee-accounts with verified employee UUID, email and role IDs; invitee completes password setup, login and MFA.
5. Employee offboarding: HR status Inactive blocks and revokes login. Restoring HR Active alone does not reactivate the login account; use the authorized Settings reactivation route.
6. Subscriptions: Company Admin GET /subscriptions/me and submit one pending renewal request; Super Admin decides. Expired-company renewal-only sessions can read summary, submit/track renewal and logout. Approved renewal requires fresh login and MFA.
7. Attendance: read/update office policy, employee check-in/out, assigned-manager decision/correction. Leave: employee submits; assigned manager approves/rejects; pending request may be cancelled. Holidays are tenant/department scoped.
8. Payroll: salary structure, calculate run, submit, independent approval, separate finalization, finalized payslip. No payment recording is integrated.
9. Resources: create asset; inspect availability; issue to verified active HR Employee or Team; transfer/reallocate/return; read histories. HR employee Resources view returns that employee's active Employee allocations only. Project target is rejected.

## Response and error conventions

- Most business operations return JSON with success, message and data. Some list responses put items, total, page, limit and pages inside data. Authentication challenge/token responses have separate schemas. HTTP 204 has no body.
- Send Authorization: Bearer <access token> on protected routes. JSON requests use application/json. Logo upload uses the operation's binary media type.
- Typical errors: 401 invalid authentication/session, 403 missing entitlement/permission/scope, 404 absent or tenant-hidden record, 409 conflict, 422 field validation, 429 approved throttling. Never echo passwords, OTPs, action tokens, bearer tokens or raw request bodies in UI errors.
- Response schema column says unspecified where the route has no declared OpenAPI response model; inspect the actual operation response before binding strict frontend types.

## Complete operation catalogue

### Authentication

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/auth/login` | LoginRequest | application/json | 200 | LoginResponse |
| POST | `/api/v1/auth/mfa/enroll` | MFAEnrollmentRequest | application/json | 200 | MFAEnrollmentResponse |
| POST | `/api/v1/auth/mfa/verify` | MFAVerificationRequest | application/json | 200 | LoginResponse |
| POST | `/api/v1/auth/refresh` | RefreshRequest | application/json | 200 | LoginResponse |
| GET | `/api/v1/auth/me` | None | None | 200 | unspecified |
| POST | `/api/v1/auth/logout` | None | None | 200 | unspecified |
| POST | `/api/v1/auth/logout-all` | None | None | 200 | unspecified |
| POST | `/api/v1/auth/password/setup` | PasswordSetupRequest | application/json | 200 | unspecified |
| POST | `/api/v1/auth/password/forgot` | ForgotPasswordRequest | application/json | 200 | unspecified |
| POST | `/api/v1/auth/password/reset` | ResetPasswordRequest | application/json | 200 | unspecified |
| POST | `/api/v1/auth/password/change` | ChangePasswordRequest | application/json | 200 | unspecified |

### Companies

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/companies` | CompanyRegistration | application/json | 201 | unspecified |
| GET | `/api/v1/companies` | None | None | 200 | unspecified |
| GET | `/api/v1/companies/{company_id}` | None | None | 200 | unspecified |
| PATCH | `/api/v1/companies/{company_id}` | CompanyUpdate | application/json | 200 | unspecified |
| DELETE | `/api/v1/companies/{company_id}` | None | None | 200 | unspecified |
| PUT | `/api/v1/companies/{company_id}/subscription` | AssignmentInput | application/json | 200 | unspecified |
| POST | `/api/v1/companies/{company_id}/activate` | None | None | 200 | unspecified |
| POST | `/api/v1/companies/{company_id}/deactivate` | None | None | 200 | unspecified |
| POST | `/api/v1/companies/{company_id}/invitation/resend` | None | None | 200 | unspecified |
| PUT | `/api/v1/companies/{company_id}/logo` | string (binary) | image/png | 204 | No body or unspecified |
| GET | `/api/v1/companies/{company_id}/logo` | None | None | 200 | string (binary) |
| DELETE | `/api/v1/companies/{company_id}/logo` | None | None | 204 | No body or unspecified |

### Subscription Entitlements

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/subscriptions/me/modules` | None | None | 200 | unspecified |

### Subscription Plans

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/subscription-plans` | None | None | 200 | unspecified |
| POST | `/api/v1/subscription-plans` | PlanCreate | application/json | 201 | unspecified |
| PATCH | `/api/v1/subscription-plans/{plan_id}` | PlanUpdate | application/json | 200 | unspecified |

### Module Registry

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/module-registry` | None | None | 200 | unspecified |
| POST | `/api/v1/module-registry` | ModuleCreate | application/json | 201 | unspecified |

### Subscription Reporting

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/subscriptions/me` | None | None | 200 | unspecified |
| GET | `/api/v1/subscriptions/me/usage` | None | None | 200 | unspecified |
| GET | `/api/v1/subscriptions/me/billing-history` | None | None | 200 | unspecified |
| POST | `/api/v1/subscriptions/me/renewal-requests` | None | None | 201 | unspecified |
| GET | `/api/v1/subscriptions/me/renewal-requests` | None | None | 200 | unspecified |
| GET | `/api/v1/subscriptions/me/renewal-requests/{request_id}` | None | None | 200 | unspecified |
| GET | `/api/v1/subscriptions/renewal-requests` | None | None | 200 | unspecified |
| GET | `/api/v1/subscriptions/renewal-requests/{request_id}` | None | None | 200 | unspecified |
| POST | `/api/v1/subscriptions/renewal-requests/{request_id}/approve` | ApprovalInput | application/json | 200 | unspecified |
| POST | `/api/v1/subscriptions/renewal-requests/{request_id}/reject` | None | None | 200 | unspecified |

### Settings

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/settings/roles` | None | None | 200 | unspecified |
| POST | `/api/v1/settings/roles` | RoleName | application/json | 201 | unspecified |
| GET | `/api/v1/settings/permissions` | None | None | 200 | unspecified |
| GET | `/api/v1/settings/roles/{role_id}` | None | None | 200 | unspecified |
| PATCH | `/api/v1/settings/roles/{role_id}` | RoleName | application/json | 200 | unspecified |
| DELETE | `/api/v1/settings/roles/{role_id}` | None | None | 200 | unspecified |
| GET | `/api/v1/settings/roles/{role_id}/permissions` | None | None | 200 | unspecified |
| PUT | `/api/v1/settings/roles/{role_id}/permissions` | GrantReplacement | application/json | 200 | unspecified |
| GET | `/api/v1/settings/tenants/{tenant_id}/roles` | None | None | 200 | unspecified |
| POST | `/api/v1/settings/employee-accounts` | EmployeeOnboarding | application/json | 201 | unspecified |
| POST | `/api/v1/settings/employee-accounts/{employee_id}/reactivate` | None | None | 200 | unspecified |
| PUT | `/api/v1/settings/users/{user_id}/role` | RoleAssignment | application/json | 200 | unspecified |
| PUT | `/api/v1/settings/tenants/{tenant_id}/users/{user_id}/role` | RoleAssignment | application/json | 200 | unspecified |
| PUT | `/api/v1/settings/users/{user_id}/role-assignment-authority` | DelegationInput | application/json | 200 | unspecified |
| PUT | `/api/v1/settings/users/{user_id}/employee-onboarding-authority` | DelegationInput | application/json | 200 | unspecified |

### Security and Sessions

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/settings/security-policy` | None | None | 200 | unspecified |
| PATCH | `/api/v1/settings/security-policy` | SecurityPolicyPatch | application/json | 200 | unspecified |
| GET | `/api/v1/auth/sessions` | None | None | 200 | unspecified |
| DELETE | `/api/v1/auth/sessions/{session_id}` | None | None | 204 | No body or unspecified |
| GET | `/api/v1/settings/sessions` | None | None | 200 | unspecified |
| DELETE | `/api/v1/settings/sessions/{session_id}` | None | None | 204 | No body or unspecified |

### Audit

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/audit/events` | None | None | 200 | AuditPage |

### HR Employees

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/employees` | None | None | 200 | HRResponse_HRPage_EmployeeRecord__ |
| POST | `/api/v1/employees` | EmployeeCreate | application/json | 201 | HRResponse_EmployeeRecord_ |
| GET | `/api/v1/employees/{employee_id}` | None | None | 200 | HRResponse_EmployeeRecord_ |
| PATCH | `/api/v1/employees/{employee_id}` | EmployeeUpdate | application/json | 200 | HRResponse_EmployeeRecord_ |
| DELETE | `/api/v1/employees/{employee_id}` | None | None | 200 | HRResponse_EmployeeRecord_ |
| GET | `/api/v1/employees/{employee_id}/resources` | None | None | 200 | HRResponse_list_AllocationRecord__ |
| PATCH | `/api/v1/employees/{employee_id}/status` | StatusChange | application/json | 200 | HRResponse_EmployeeRecord_ |
| PATCH | `/api/v1/employees/{employee_id}/department` | DepartmentAssignment | application/json | 200 | HRResponse_EmployeeRecord_ |
| PATCH | `/api/v1/employees/{employee_id}/reporting-manager` | ManagerAssignment | application/json | 200 | HRResponse_EmployeeRecord_ |
| PATCH | `/api/v1/employees/{employee_id}/designation` | DesignationUpdate | application/json | 200 | HRResponse_EmployeeRecord_ |

### HR Departments and Teams

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/departments` | None | None | 200 | HRResponse_list_DepartmentRecord__ |
| POST | `/api/v1/departments` | DepartmentCreate | application/json | 201 | HRResponse_DepartmentRecord_ |
| GET | `/api/v1/departments/{department_id}` | None | None | 200 | HRResponse_DepartmentRecord_ |
| PATCH | `/api/v1/departments/{department_id}` | DepartmentUpdate | application/json | 200 | HRResponse_DepartmentRecord_ |
| DELETE | `/api/v1/departments/{department_id}` | None | None | 200 | HRResponse_DepartmentRecord_ |
| PATCH | `/api/v1/departments/{department_id}/manager` | DepartmentManagerAssignment | application/json | 200 | HRResponse_DepartmentRecord_ |
| GET | `/api/v1/departments/{department_id}/teams` | None | None | 200 | HRResponse_list_TeamRecord__ |
| GET | `/api/v1/teams` | None | None | 200 | HRResponse_HRPage_TeamRecord__ |
| POST | `/api/v1/teams` | TeamCreate | application/json | 201 | HRResponse_TeamRecord_ |
| GET | `/api/v1/teams/{team_id}` | None | None | 200 | HRResponse_TeamRecord_ |
| PATCH | `/api/v1/teams/{team_id}` | TeamUpdate | application/json | 200 | HRResponse_TeamRecord_ |
| DELETE | `/api/v1/teams/{team_id}` | None | None | 200 | HRResponse_TeamRecord_ |
| GET | `/api/v1/departments/{department_id}/employees` | None | None | 200 | HRResponse_list_EmployeeRecord__ |
| GET | `/api/v1/teams/{team_id}/employees` | None | None | 200 | HRResponse_list_EmployeeRecord__ |
| POST | `/api/v1/teams/{team_id}/employees` | EmployeeIds | application/json | 200 | HRResponse_list_EmployeeRecord__ |
| DELETE | `/api/v1/teams/{team_id}/employees/{employee_id}` | None | None | 200 | HRResponse_dict_str__bool__ |

### HR Mailbox Verification

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/employees/{employee_id}/mailbox-verification` | None | None | 202 | unspecified |
| DELETE | `/api/v1/employees/{employee_id}/mailbox-verification` | None | None | 200 | unspecified |
| POST | `/api/v1/hr/mailbox-verification/confirm` | MailboxConfirmation | application/json | 200 | unspecified |

### HR Attendance

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/attendance/policy` | None | None | 200 | HRResponse_Union_AttendancePolicy__NoneType__ |
| PUT | `/api/v1/attendance/policy` | AttendancePolicy | application/json | 200 | HRResponse_AttendancePolicy_ |
| GET | `/api/v1/attendance/pending-approval` | None | None | 200 | HRResponse_HRPage_AttendanceRecord__ |
| GET | `/api/v1/attendance` | None | None | 200 | HRResponse_HRPage_AttendanceRecord__ |
| POST | `/api/v1/attendance/check-in` | AttendanceCheckIn | application/json | 201 | HRResponse_AttendanceRecord_ |
| POST | `/api/v1/attendance/check-out` | AttendanceCheckOut | application/json | 200 | HRResponse_AttendanceRecord_ |
| GET | `/api/v1/attendance/monthly-summary` | None | None | 200 | HRResponse_dict_ |
| GET | `/api/v1/attendance/reports` | None | None | 200 | HRResponse_dict_ |
| GET | `/api/v1/attendance/{attendance_id}` | None | None | 200 | HRResponse_AttendanceRecord_ |
| PATCH | `/api/v1/attendance/{attendance_id}/decision` | AttendanceDecision | application/json | 200 | HRResponse_AttendanceRecord_ |
| POST | `/api/v1/attendance/{attendance_id}/correction-request` | AttendanceCorrectionRequest | application/json | 200 | HRResponse_AttendanceRecord_ |
| PATCH | `/api/v1/attendance/{attendance_id}/approve-correction` | AttendanceCorrectionDecision | application/json | 200 | HRResponse_AttendanceRecord_ |

### HR Leave and Holidays

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/leaves` | None | None | 200 | HRResponse_HRPage_LeaveRecord__ |
| POST | `/api/v1/leaves` | LeaveCreate | application/json | 201 | HRResponse_LeaveRecord_ |
| GET | `/api/v1/leaves/balance/{employee_id}` | None | None | 200 | HRResponse_LeaveBalance_ |
| GET | `/api/v1/leaves/reports` | None | None | 200 | HRResponse_dict_ |
| GET | `/api/v1/leaves/{leave_id}` | None | None | 200 | HRResponse_LeaveRecord_ |
| PATCH | `/api/v1/leaves/{leave_id}/approve` | LeaveDecision | application/json | 200 | HRResponse_LeaveRecord_ |
| PATCH | `/api/v1/leaves/{leave_id}/reject` | LeaveDecision | application/json | 200 | HRResponse_LeaveRecord_ |
| POST | `/api/v1/leaves/{leave_id}/cancel` | None | None | 200 | HRResponse_LeaveRecord_ |
| GET | `/api/v1/holiday-calendar` | None | None | 200 | HRResponse_list_HolidayRecord__ |
| POST | `/api/v1/holiday-calendar` | HolidayCreate | application/json | 201 | HRResponse_HolidayRecord_ |
| PATCH | `/api/v1/holiday-calendar/{holiday_id}` | HolidayUpdate | application/json | 200 | HRResponse_HolidayRecord_ |
| DELETE | `/api/v1/holiday-calendar/{holiday_id}` | None | None | 200 | HRResponse_HolidayRecord_ |

### HR Payroll

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/payroll/salary-structures` | None | None | 200 | HRResponse_list_SalaryStructureRecord__ |
| POST | `/api/v1/payroll/salary-structures` | SalaryStructureCreate | application/json | 201 | HRResponse_SalaryStructureRecord_ |
| PATCH | `/api/v1/payroll/salary-structures/{structure_id}` | SalaryStructureCreate | application/json | 200 | HRResponse_SalaryStructureRecord_ |
| POST | `/api/v1/payroll/run` | PayrollRunRequest | application/json | 201 | HRResponse_PayrollRecord_ |
| PATCH | `/api/v1/payroll/{payroll_id}/submit-approval` | None | None | 200 | HRResponse_PayrollRecord_ |
| PATCH | `/api/v1/payroll/{payroll_id}/approve` | None | None | 200 | HRResponse_PayrollRecord_ |
| PATCH | `/api/v1/payroll/{payroll_id}/reject` | PayrollRejection | application/json | 200 | HRResponse_PayrollRecord_ |
| PATCH | `/api/v1/payroll/{payroll_id}/finalize` | None | None | 200 | HRResponse_PayrollRecord_ |
| GET | `/api/v1/payroll/{payroll_id}/payslip` | None | None | 200 | HRResponse_PayrollLine_ |
| GET | `/api/v1/payroll/reports` | None | None | 200 | HRResponse_list_dict__ |

### Resources

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/resources` | None | None | 200 | ResourcesResponse_ResourcePage_ |
| POST | `/api/v1/resources` | ResourceCreate | application/json | 201 | ResourcesResponse_ResourceRecord_ |
| GET | `/api/v1/resources/{resource_id}` | None | None | 200 | ResourcesResponse_ResourceRecord_ |
| PATCH | `/api/v1/resources/{resource_id}` | ResourceUpdate | application/json | 200 | ResourcesResponse_ResourceRecord_ |
| DELETE | `/api/v1/resources/{resource_id}` | None | None | 200 | ResourcesResponse_ResourceRecord_ |
| GET | `/api/v1/resources/{resource_id}/availability` | None | None | 200 | ResourcesResponse_ResourceAvailability_ |
| PATCH | `/api/v1/resources/{resource_id}/availability` | ResourceStatusUpdate | application/json | 200 | ResourcesResponse_ResourceAvailability_ |
| GET | `/api/v1/resources/{resource_id}/availability/history` | None | None | 200 | ResourcesResponse_list_AvailabilityEvent__ |
| POST | `/api/v1/resources/{resource_id}/allocations` | AllocationIssue | application/json | 201 | ResourcesResponse_AllocationRecord_ |
| GET | `/api/v1/resources/{resource_id}/allocations` | None | None | 200 | ResourcesResponse_list_AllocationRecord__ |
| GET | `/api/v1/allocations` | None | None | 200 | ResourcesResponse_AllocationPage_ |
| GET | `/api/v1/allocations/{allocation_id}` | None | None | 200 | ResourcesResponse_AllocationRecord_ |
| POST | `/api/v1/allocations/{allocation_id}/return` | AllocationReturn | application/json | 200 | ResourcesResponse_AllocationRecord_ |
| POST | `/api/v1/allocations/{allocation_id}/transfer` | AllocationTransfer | application/json | 200 | ResourcesResponse_AllocationRecord_ |
| POST | `/api/v1/allocations/{allocation_id}/reallocate` | AllocationIssue | application/json | 201 | ResourcesResponse_AllocationRecord_ |

### Health

| Method | Exact path | Request body schema | Media | Success status | Declared response model |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/health` | None | None | 200 | unspecified |

## Request-body schemas

Fields are derived from live OpenAPI. Required fields must be present. Optional fields may still reject explicit null. Nested model names refer to OpenAPI components. Do not submit type names or placeholders as literal values.

### AllocationIssue

| Field | Type | Required |
| --- | --- | --- |
| `assigneeType` | AssigneeType | Yes |
| `assigneeId` | string (uuid) | Yes |
| `issuedAt` | string (date-time) or null | No |
| `expectedReturnAt` | string (date-time) or null | No |
| `notes` | string or null | No |

### AllocationReturn

| Field | Type | Required |
| --- | --- | --- |
| `returnedAt` | string (date-time) or null | No |
| `notes` | string or null | No |

### AllocationTransfer

| Field | Type | Required |
| --- | --- | --- |
| `assigneeType` | AssigneeType | Yes |
| `assigneeId` | string (uuid) | Yes |
| `transferredAt` | string (date-time) or null | No |
| `expectedReturnAt` | string (date-time) or null | No |
| `notes` | string or null | No |

### ApprovalInput

| Field | Type | Required |
| --- | --- | --- |
| `start_date` | string (date) | Yes |
| `expiry_date` | string (date) | Yes |

### AssignmentInput

| Field | Type | Required |
| --- | --- | --- |
| `plan_id` | string (uuid) | Yes |
| `start_date` | string (date) | Yes |
| `expiry_date` | string (date) | Yes |

### AttendanceCheckIn

| Field | Type | Required |
| --- | --- | --- |
| `employeeId` | string (uuid) | Yes |
| `occurredAt` | string (date-time) or null | No |

### AttendanceCheckOut

| Field | Type | Required |
| --- | --- | --- |
| `employeeId` | string (uuid) | Yes |
| `occurredAt` | string (date-time) or null | No |
| `unpaidBreaks` | array of AttendanceBreak | No |

### AttendanceCorrectionDecision

| Field | Type | Required |
| --- | --- | --- |
| `decision` | enum approve, reject | Yes |
| `reason` | string or null | No |

### AttendanceCorrectionRequest

| Field | Type | Required |
| --- | --- | --- |
| `requestedCheckInAt` | string (date-time) or null | No |
| `requestedCheckOutAt` | string (date-time) or null | No |
| `reason` | string | Yes |

### AttendanceDecision

| Field | Type | Required |
| --- | --- | --- |
| `decision` | enum approve, reject | Yes |
| `reason` | string or null | No |

### AttendancePolicy

| Field | Type | Required |
| --- | --- | --- |
| `timezone` | string | Yes |
| `workingDays` | array of enum 1, 2, 3, 4, 5, 6, 7 | Yes |
| `officeStart` | string (time) | Yes |
| `officeEnd` | string (time) | Yes |
| `lateGraceMinutes` | integer | Yes |
| `fullDayMinutes` | integer | Yes |
| `halfDayMinutes` | integer | Yes |

### ChangePasswordRequest

| Field | Type | Required |
| --- | --- | --- |
| `current_password` | string (password) | Yes |
| `new_password` | string (password) | Yes |

### CompanyRegistration

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | Yes |
| `email` | string (email) | Yes |
| `phone` | string | Yes |
| `address` | string | Yes |
| `country` | string | Yes |
| `gst_number` | string or null | No |
| `admin` | InitialAdmin | Yes |
| `subscription` | AssignmentInput | Yes |

### CompanyUpdate

| Field | Type | Required |
| --- | --- | --- |
| `name` | string or null | No |
| `email` | string (email) or null | No |
| `phone` | string or null | No |
| `address` | string or null | No |
| `country` | string or null | No |
| `gst_number` | string or null | No |

### DelegationInput

| Field | Type | Required |
| --- | --- | --- |
| `enabled` | boolean | Yes |

### DepartmentAssignment

| Field | Type | Required |
| --- | --- | --- |
| `departmentId` | string (uuid) or null | Yes |

### DepartmentCreate

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | Yes |
| `code` | string or null | No |
| `description` | string or null | No |
| `managerId` | string (uuid) or null | No |

### DepartmentManagerAssignment

| Field | Type | Required |
| --- | --- | --- |
| `managerId` | string (uuid) or null | Yes |

### DepartmentUpdate

| Field | Type | Required |
| --- | --- | --- |
| `name` | string or null | No |
| `code` | string or null | No |
| `description` | string or null | No |
| `managerId` | string (uuid) or null | No |

### DesignationUpdate

| Field | Type | Required |
| --- | --- | --- |
| `designation` | string or null | Yes |

### EmployeeCreate

| Field | Type | Required |
| --- | --- | --- |
| `employeeCode` | string | Yes |
| `firstName` | string | Yes |
| `lastName` | string | Yes |
| `email` | string (email) | Yes |
| `phone` | string or null | No |
| `designation` | string or null | No |
| `departmentId` | string (uuid) or null | No |
| `reportingManagerId` | string (uuid) or null | No |
| `employmentStatus` | EmploymentStatus | No |
| `employmentType` | string or null | No |
| `joiningDate` | string (date) or null | No |
| `address` | string or null | No |
| `notes` | string or null | No |

### EmployeeIds

| Field | Type | Required |
| --- | --- | --- |
| `employeeIds` | array of string (uuid) | Yes |

### EmployeeOnboarding

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | Yes |
| `employee_id` | string (uuid) | Yes |
| `email` | string (email) | Yes |
| `role_ids` | array of string (uuid) | Yes |

### EmployeeUpdate

| Field | Type | Required |
| --- | --- | --- |
| `employeeCode` | string or null | No |
| `firstName` | string or null | No |
| `lastName` | string or null | No |
| `email` | string (email) or null | No |
| `phone` | string or null | No |
| `designation` | string or null | No |
| `departmentId` | string (uuid) or null | No |
| `reportingManagerId` | string (uuid) or null | No |
| `employmentStatus` | EmploymentStatus or null | No |
| `employmentType` | string or null | No |
| `joiningDate` | string (date) or null | No |
| `address` | string or null | No |
| `notes` | string or null | No |

### ForgotPasswordRequest

| Field | Type | Required |
| --- | --- | --- |
| `email` | string (email) | Yes |

### GrantReplacement

| Field | Type | Required |
| --- | --- | --- |
| `grants` | array of GrantInput | Yes |

### HolidayCreate

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | Yes |
| `holidayDate` | string (date) | Yes |
| `description` | string or null | No |
| `departmentId` | string (uuid) or null | No |

### HolidayUpdate

| Field | Type | Required |
| --- | --- | --- |
| `name` | string or null | No |
| `holidayDate` | string (date) or null | No |
| `description` | string or null | No |
| `departmentId` | string (uuid) or null | No |

### LeaveCreate

| Field | Type | Required |
| --- | --- | --- |
| `employeeId` | string (uuid) | Yes |
| `leaveType` | string | Yes |
| `startDate` | string (date) | Yes |
| `endDate` | string (date) | Yes |
| `reason` | string or null | No |

### LeaveDecision

| Field | Type | Required |
| --- | --- | --- |
| `reason` | string or null | No |

### LoginRequest

| Field | Type | Required |
| --- | --- | --- |
| `email` | string (email) | Yes |
| `password` | string (password) | Yes |

### MFAEnrollmentRequest

| Field | Type | Required |
| --- | --- | --- |
| `challenge_id` | string (uuid) | Yes |

### MFAVerificationRequest

| Field | Type | Required |
| --- | --- | --- |
| `challenge_id` | string (uuid) | Yes |
| `code` | string | Yes |

### MailboxConfirmation

| Field | Type | Required |
| --- | --- | --- |
| `token` | string (password) | Yes |

### ManagerAssignment

| Field | Type | Required |
| --- | --- | --- |
| `reportingManagerId` | string (uuid) or null | Yes |

### ModuleCreate

| Field | Type | Required |
| --- | --- | --- |
| `code` | string | Yes |
| `name` | string | Yes |

### PasswordSetupRequest

| Field | Type | Required |
| --- | --- | --- |
| `token` | string (password) | Yes |
| `password` | string (password) | Yes |

### PayrollRejection

| Field | Type | Required |
| --- | --- | --- |
| `reason` | string | Yes |

### PayrollRunRequest

| Field | Type | Required |
| --- | --- | --- |
| `periodYear` | integer | Yes |
| `periodMonth` | integer | Yes |
| `employeeIds` | array of string (uuid) or null | No |
| `idempotencyKey` | string or null | No |

### PlanCreate

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | Yes |
| `price` | number or string or null | No |
| `billing_cycle` | string or null | No |
| `module_ids` | array of string (uuid) | No |

### PlanUpdate

| Field | Type | Required |
| --- | --- | --- |
| `name` | string or null | No |
| `price` | number or string or null | No |
| `billing_cycle` | string or null | No |
| `module_ids` | array of string (uuid) | No |

### RefreshRequest

| Field | Type | Required |
| --- | --- | --- |
| `session_id` | string (uuid) | Yes |
| `user_id` | string (uuid) | Yes |
| `tenant_id` | string (uuid) or null | No |
| `refresh_token` | string (password) | Yes |

### ResetPasswordRequest

| Field | Type | Required |
| --- | --- | --- |
| `token` | string (password) | Yes |
| `password` | string (password) | Yes |

### ResourceCreate

| Field | Type | Required |
| --- | --- | --- |
| `assetTag` | string | Yes |
| `name` | string | Yes |
| `category` | ResourceCategory | Yes |
| `description` | string or null | No |
| `manufacturer` | string or null | No |
| `model` | string or null | No |
| `serialNumber` | string or null | No |
| `purchaseDate` | string (date) or null | No |
| `warrantyEndDate` | string (date) or null | No |
| `purchaseCost` | number or string or null | No |
| `currency` | string | No |
| `location` | string or null | No |
| `notes` | string or null | No |
| `initialStatus` | ResourceStatus | No |

### ResourceStatusUpdate

| Field | Type | Required |
| --- | --- | --- |
| `status` | ResourceStatus | Yes |
| `reason` | string or null | No |

### ResourceUpdate

| Field | Type | Required |
| --- | --- | --- |
| `assetTag` | string or null | No |
| `name` | string or null | No |
| `category` | ResourceCategory or null | No |
| `description` | string or null | No |
| `manufacturer` | string or null | No |
| `model` | string or null | No |
| `serialNumber` | string or null | No |
| `purchaseDate` | string (date) or null | No |
| `warrantyEndDate` | string (date) or null | No |
| `purchaseCost` | number or string or null | No |
| `currency` | string or null | No |
| `location` | string or null | No |
| `notes` | string or null | No |

### RoleAssignment

| Field | Type | Required |
| --- | --- | --- |
| `role_id` | string (uuid) or null | No |
| `role_ids` | array of string (uuid) or null | No |

### RoleName

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | Yes |

### SalaryStructureCreate

| Field | Type | Required |
| --- | --- | --- |
| `employeeId` | string (uuid) | Yes |
| `currency` | string | Yes |
| `effectiveFrom` | string (date) | Yes |
| `components` | array of SalaryComponent-Input | Yes |

### SecurityPolicyPatch

| Field | Type | Required |
| --- | --- | --- |
| `password_min_length` | integer or null | No |
| `session_idle_minutes` | integer or null | No |
| `session_max_hours` | integer or null | No |

### StatusChange

| Field | Type | Required |
| --- | --- | --- |
| `employmentStatus` | EmploymentStatus | Yes |
| `reason` | string or null | No |

### TeamCreate

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | Yes |
| `departmentId` | string (uuid) | Yes |
| `code` | string or null | No |
| `description` | string or null | No |
| `managerId` | string (uuid) or null | No |
| `status` | string | No |

### TeamUpdate

| Field | Type | Required |
| --- | --- | --- |
| `name` | string or null | No |
| `code` | string or null | No |
| `description` | string or null | No |
| `managerId` | string (uuid) or null | No |
| `status` | string or null | No |

## Declared response model index

| Model | Top-level fields |
| --- | --- |
| AuditPage | success, data, total, limit, offset |
| HRResponse_AttendancePolicy_ | success, message, data |
| HRResponse_AttendanceRecord_ | success, message, data |
| HRResponse_DepartmentRecord_ | success, message, data |
| HRResponse_EmployeeRecord_ | success, message, data |
| HRResponse_HRPage_AttendanceRecord__ | success, message, data |
| HRResponse_HRPage_EmployeeRecord__ | success, message, data |
| HRResponse_HRPage_LeaveRecord__ | success, message, data |
| HRResponse_HRPage_TeamRecord__ | success, message, data |
| HRResponse_HolidayRecord_ | success, message, data |
| HRResponse_LeaveBalance_ | success, message, data |
| HRResponse_LeaveRecord_ | success, message, data |
| HRResponse_PayrollLine_ | success, message, data |
| HRResponse_PayrollRecord_ | success, message, data |
| HRResponse_SalaryStructureRecord_ | success, message, data |
| HRResponse_TeamRecord_ | success, message, data |
| HRResponse_Union_AttendancePolicy__NoneType__ | success, message, data |
| HRResponse_dict_ | success, message, data |
| HRResponse_dict_str__bool__ | success, message, data |
| HRResponse_list_AllocationRecord__ | success, message, data |
| HRResponse_list_DepartmentRecord__ | success, message, data |
| HRResponse_list_EmployeeRecord__ | success, message, data |
| HRResponse_list_HolidayRecord__ | success, message, data |
| HRResponse_list_SalaryStructureRecord__ | success, message, data |
| HRResponse_list_TeamRecord__ | success, message, data |
| HRResponse_list_dict__ | success, message, data |
| LoginResponse | next_step, challenge_id, access_token, refresh_token, token_type, expires_in |
| MFAEnrollmentResponse | challenge_id, provisioning_uri |
| ResourcesResponse_AllocationPage_ | success, message, data |
| ResourcesResponse_AllocationRecord_ | success, message, data |
| ResourcesResponse_ResourceAvailability_ | success, message, data |
| ResourcesResponse_ResourcePage_ | success, message, data |
| ResourcesResponse_ResourceRecord_ | success, message, data |
| ResourcesResponse_list_AllocationRecord__ | success, message, data |
| ResourcesResponse_list_AvailabilityEvent__ | success, message, data |

## Known handoff limits

- Running-server health, OpenAPI route presence and unauthenticated 401 were verified. Full automated suite passed 213 tests, but authenticated live Resources lifecycle is still pending.
- The allocation event-notes visibility rule for ordinary users with explicit read grants is unresolved. Frontend should not assume these notes are universally appropriate to display.
- In-memory data resets on restart and requires one worker. No database or unrelated business module has been integrated.

## Nested request models

These models are referenced by the body structures above. Read the entire parent and nested model before building a form.

### AssigneeType

| Field | Type | Required |
| --- | --- | --- |
| See OpenAPI | Enum or generated type | ? |

### AttendanceBreak

| Field | Type | Required |
| --- | --- | --- |
| `startAt` | string (date-time) | Yes |
| `endAt` | string (date-time) | Yes |

### DataScope

| Field | Type | Required |
| --- | --- | --- |
| See OpenAPI | Enum or generated type | ? |

### EmploymentStatus

| Field | Type | Required |
| --- | --- | --- |
| See OpenAPI | Enum or generated type | ? |

### GrantInput

| Field | Type | Required |
| --- | --- | --- |
| `permission_id` | string (uuid) | Yes |
| `scope` | DataScope | Yes |

### InitialAdmin

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | Yes |
| `email` | string (email) | Yes |
| `phone` | string or null | No |

### ResourceCategory

| Field | Type | Required |
| --- | --- | --- |
| See OpenAPI | Enum or generated type | ? |

### ResourceStatus

| Field | Type | Required |
| --- | --- | --- |
| See OpenAPI | Enum or generated type | ? |

### SalaryComponent-Input

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | Yes |
| `kind` | string | Yes |
| `amount` | number or string | Yes |

## Path and query parameters

Parameters below are declared by OpenAPI. Query filters, counts, sorting and pagination must use these exact names.

| Method | Path | Parameter | Location | Type | Required |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/companies` | `search` | query | string or null | No |
| GET | `/api/v1/companies` | `status` | query | CompanyStatus or null | No |
| GET | `/api/v1/companies` | `plan_id` | query | string (uuid) or null | No |
| GET | `/api/v1/companies/{company_id}` | `company_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/companies/{company_id}` | `company_id` | path | string (uuid) | Yes |
| DELETE | `/api/v1/companies/{company_id}` | `company_id` | path | string (uuid) | Yes |
| PUT | `/api/v1/companies/{company_id}/subscription` | `company_id` | path | string (uuid) | Yes |
| POST | `/api/v1/companies/{company_id}/activate` | `company_id` | path | string (uuid) | Yes |
| POST | `/api/v1/companies/{company_id}/deactivate` | `company_id` | path | string (uuid) | Yes |
| POST | `/api/v1/companies/{company_id}/invitation/resend` | `company_id` | path | string (uuid) | Yes |
| PUT | `/api/v1/companies/{company_id}/logo` | `company_id` | path | string (uuid) | Yes |
| GET | `/api/v1/companies/{company_id}/logo` | `company_id` | path | string (uuid) | Yes |
| DELETE | `/api/v1/companies/{company_id}/logo` | `company_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/subscription-plans/{plan_id}` | `plan_id` | path | string (uuid) | Yes |
| GET | `/api/v1/subscriptions/me/renewal-requests` | `status` | query | enum pending, approved, rejected or null | No |
| GET | `/api/v1/subscriptions/me/renewal-requests` | `offset` | query | integer | No |
| GET | `/api/v1/subscriptions/me/renewal-requests` | `limit` | query | integer | No |
| GET | `/api/v1/subscriptions/me/renewal-requests/{request_id}` | `request_id` | path | string (uuid) | Yes |
| GET | `/api/v1/subscriptions/renewal-requests` | `tenant_id` | query | string (uuid) or null | No |
| GET | `/api/v1/subscriptions/renewal-requests` | `status` | query | enum pending, approved, rejected or null | No |
| GET | `/api/v1/subscriptions/renewal-requests` | `offset` | query | integer | No |
| GET | `/api/v1/subscriptions/renewal-requests` | `limit` | query | integer | No |
| GET | `/api/v1/subscriptions/renewal-requests/{request_id}` | `request_id` | path | string (uuid) | Yes |
| POST | `/api/v1/subscriptions/renewal-requests/{request_id}/approve` | `request_id` | path | string (uuid) | Yes |
| POST | `/api/v1/subscriptions/renewal-requests/{request_id}/reject` | `request_id` | path | string (uuid) | Yes |
| GET | `/api/v1/settings/roles/{role_id}` | `role_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/settings/roles/{role_id}` | `role_id` | path | string (uuid) | Yes |
| DELETE | `/api/v1/settings/roles/{role_id}` | `role_id` | path | string (uuid) | Yes |
| GET | `/api/v1/settings/roles/{role_id}/permissions` | `role_id` | path | string (uuid) | Yes |
| PUT | `/api/v1/settings/roles/{role_id}/permissions` | `role_id` | path | string (uuid) | Yes |
| GET | `/api/v1/settings/tenants/{tenant_id}/roles` | `tenant_id` | path | string (uuid) | Yes |
| POST | `/api/v1/settings/employee-accounts/{employee_id}/reactivate` | `employee_id` | path | string (uuid) | Yes |
| PUT | `/api/v1/settings/users/{user_id}/role` | `user_id` | path | string (uuid) | Yes |
| PUT | `/api/v1/settings/tenants/{tenant_id}/users/{user_id}/role` | `tenant_id` | path | string (uuid) | Yes |
| PUT | `/api/v1/settings/tenants/{tenant_id}/users/{user_id}/role` | `user_id` | path | string (uuid) | Yes |
| PUT | `/api/v1/settings/users/{user_id}/role-assignment-authority` | `user_id` | path | string (uuid) | Yes |
| PUT | `/api/v1/settings/users/{user_id}/employee-onboarding-authority` | `user_id` | path | string (uuid) | Yes |
| GET | `/api/v1/auth/sessions` | `limit` | query | integer | No |
| GET | `/api/v1/auth/sessions` | `offset` | query | integer | No |
| DELETE | `/api/v1/auth/sessions/{session_id}` | `session_id` | path | string (uuid) | Yes |
| GET | `/api/v1/settings/sessions` | `limit` | query | integer | No |
| GET | `/api/v1/settings/sessions` | `offset` | query | integer | No |
| GET | `/api/v1/settings/sessions` | `user_id` | query | string (uuid) or null | No |
| DELETE | `/api/v1/settings/sessions/{session_id}` | `session_id` | path | string (uuid) | Yes |
| GET | `/api/v1/audit/events` | `actor_id` | query | string (uuid) or null | No |
| GET | `/api/v1/audit/events` | `tenant_id` | query | string (uuid) or null | No |
| GET | `/api/v1/audit/events` | `module` | query | string or null | No |
| GET | `/api/v1/audit/events` | `feature` | query | string or null | No |
| GET | `/api/v1/audit/events` | `action` | query | string or null | No |
| GET | `/api/v1/audit/events` | `resource_type` | query | string or null | No |
| GET | `/api/v1/audit/events` | `resource_id` | query | string (uuid) or null | No |
| GET | `/api/v1/audit/events` | `outcome` | query | enum success, failure or null | No |
| GET | `/api/v1/audit/events` | `visibility` | query | enum platform, tenant or null | No |
| GET | `/api/v1/audit/events` | `start_at` | query | string (date-time) or null | No |
| GET | `/api/v1/audit/events` | `end_at` | query | string (date-time) or null | No |
| GET | `/api/v1/audit/events` | `sort` | query | enum newest, oldest | No |
| GET | `/api/v1/audit/events` | `offset` | query | integer | No |
| GET | `/api/v1/audit/events` | `limit` | query | integer | No |
| GET | `/api/v1/employees` | `search` | query | string or null | No |
| GET | `/api/v1/employees` | `departmentId` | query | string (uuid) or null | No |
| GET | `/api/v1/employees` | `employmentStatus` | query | EmploymentStatus or null | No |
| GET | `/api/v1/employees` | `page` | query | integer | No |
| GET | `/api/v1/employees` | `limit` | query | integer | No |
| GET | `/api/v1/employees` | `employmentType` | query | string or null | No |
| GET | `/api/v1/employees` | `designation` | query | string or null | No |
| GET | `/api/v1/employees` | `joiningFrom` | query | string (date) or null | No |
| GET | `/api/v1/employees` | `joiningTo` | query | string (date) or null | No |
| GET | `/api/v1/employees` | `sortBy` | query | enum lastName, firstName, employeeCode, joiningDate, designation | No |
| GET | `/api/v1/employees` | `sortOrder` | query | enum asc, desc | No |
| GET | `/api/v1/employees/{employee_id}` | `employee_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/employees/{employee_id}` | `employee_id` | path | string (uuid) | Yes |
| DELETE | `/api/v1/employees/{employee_id}` | `employee_id` | path | string (uuid) | Yes |
| GET | `/api/v1/employees/{employee_id}/resources` | `employee_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/employees/{employee_id}/status` | `employee_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/employees/{employee_id}/department` | `employee_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/employees/{employee_id}/reporting-manager` | `employee_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/employees/{employee_id}/designation` | `employee_id` | path | string (uuid) | Yes |
| GET | `/api/v1/departments/{department_id}` | `department_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/departments/{department_id}` | `department_id` | path | string (uuid) | Yes |
| DELETE | `/api/v1/departments/{department_id}` | `department_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/departments/{department_id}/manager` | `department_id` | path | string (uuid) | Yes |
| GET | `/api/v1/departments/{department_id}/teams` | `department_id` | path | string (uuid) | Yes |
| GET | `/api/v1/teams` | `departmentId` | query | string (uuid) or null | No |
| GET | `/api/v1/teams` | `status` | query | enum Active, Inactive or null | No |
| GET | `/api/v1/teams` | `search` | query | string or null | No |
| GET | `/api/v1/teams` | `page` | query | integer | No |
| GET | `/api/v1/teams` | `limit` | query | integer | No |
| GET | `/api/v1/teams/{team_id}` | `team_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/teams/{team_id}` | `team_id` | path | string (uuid) | Yes |
| DELETE | `/api/v1/teams/{team_id}` | `team_id` | path | string (uuid) | Yes |
| GET | `/api/v1/departments/{department_id}/employees` | `department_id` | path | string (uuid) | Yes |
| GET | `/api/v1/teams/{team_id}/employees` | `team_id` | path | string (uuid) | Yes |
| POST | `/api/v1/teams/{team_id}/employees` | `team_id` | path | string (uuid) | Yes |
| DELETE | `/api/v1/teams/{team_id}/employees/{employee_id}` | `team_id` | path | string (uuid) | Yes |
| DELETE | `/api/v1/teams/{team_id}/employees/{employee_id}` | `employee_id` | path | string (uuid) | Yes |
| POST | `/api/v1/employees/{employee_id}/mailbox-verification` | `employee_id` | path | string (uuid) | Yes |
| DELETE | `/api/v1/employees/{employee_id}/mailbox-verification` | `employee_id` | path | string (uuid) | Yes |
| GET | `/api/v1/attendance/pending-approval` | `employeeId` | query | string (uuid) or null | No |
| GET | `/api/v1/attendance/pending-approval` | `page` | query | integer | No |
| GET | `/api/v1/attendance/pending-approval` | `limit` | query | integer | No |
| GET | `/api/v1/attendance` | `employeeId` | query | string (uuid) or null | No |
| GET | `/api/v1/attendance` | `fromDate` | query | string (date) or null | No |
| GET | `/api/v1/attendance` | `toDate` | query | string (date) or null | No |
| GET | `/api/v1/attendance` | `page` | query | integer | No |
| GET | `/api/v1/attendance` | `limit` | query | integer | No |
| GET | `/api/v1/attendance/monthly-summary` | `employeeId` | query | string (uuid) | Yes |
| GET | `/api/v1/attendance/monthly-summary` | `year` | query | integer | Yes |
| GET | `/api/v1/attendance/monthly-summary` | `month` | query | integer | Yes |
| GET | `/api/v1/attendance/reports` | `employeeId` | query | string (uuid) or null | No |
| GET | `/api/v1/attendance/reports` | `fromDate` | query | string (date) or null | No |
| GET | `/api/v1/attendance/reports` | `toDate` | query | string (date) or null | No |
| GET | `/api/v1/attendance/reports` | `page` | query | integer | No |
| GET | `/api/v1/attendance/reports` | `limit` | query | integer | No |
| GET | `/api/v1/attendance/{attendance_id}` | `attendance_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/attendance/{attendance_id}/decision` | `attendance_id` | path | string (uuid) | Yes |
| POST | `/api/v1/attendance/{attendance_id}/correction-request` | `attendance_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/attendance/{attendance_id}/approve-correction` | `attendance_id` | path | string (uuid) | Yes |
| GET | `/api/v1/leaves` | `employeeId` | query | string (uuid) or null | No |
| GET | `/api/v1/leaves` | `statusFilter` | query | LeaveStatus or null | No |
| GET | `/api/v1/leaves` | `fromDate` | query | string (date) or null | No |
| GET | `/api/v1/leaves` | `toDate` | query | string (date) or null | No |
| GET | `/api/v1/leaves` | `page` | query | integer | No |
| GET | `/api/v1/leaves` | `limit` | query | integer | No |
| GET | `/api/v1/leaves/balance/{employee_id}` | `employee_id` | path | string (uuid) | Yes |
| GET | `/api/v1/leaves/balance/{employee_id}` | `leaveType` | query | string | Yes |
| GET | `/api/v1/leaves/reports` | `year` | query | integer or null | No |
| GET | `/api/v1/leaves/reports` | `employeeId` | query | string (uuid) or null | No |
| GET | `/api/v1/leaves/{leave_id}` | `leave_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/leaves/{leave_id}/approve` | `leave_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/leaves/{leave_id}/reject` | `leave_id` | path | string (uuid) | Yes |
| POST | `/api/v1/leaves/{leave_id}/cancel` | `leave_id` | path | string (uuid) | Yes |
| GET | `/api/v1/holiday-calendar` | `year` | query | integer or null | No |
| GET | `/api/v1/holiday-calendar` | `departmentId` | query | string (uuid) or null | No |
| PATCH | `/api/v1/holiday-calendar/{holiday_id}` | `holiday_id` | path | string (uuid) | Yes |
| DELETE | `/api/v1/holiday-calendar/{holiday_id}` | `holiday_id` | path | string (uuid) | Yes |
| GET | `/api/v1/payroll/salary-structures` | `employeeId` | query | string (uuid) or null | No |
| PATCH | `/api/v1/payroll/salary-structures/{structure_id}` | `structure_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/payroll/{payroll_id}/submit-approval` | `payroll_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/payroll/{payroll_id}/approve` | `payroll_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/payroll/{payroll_id}/reject` | `payroll_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/payroll/{payroll_id}/finalize` | `payroll_id` | path | string (uuid) | Yes |
| GET | `/api/v1/payroll/{payroll_id}/payslip` | `payroll_id` | path | string (uuid) | Yes |
| GET | `/api/v1/payroll/{payroll_id}/payslip` | `employeeId` | query | string (uuid) | Yes |
| GET | `/api/v1/payroll/reports` | `year` | query | integer or null | No |
| GET | `/api/v1/payroll/reports` | `month` | query | integer or null | No |
| GET | `/api/v1/payroll/reports` | `employeeId` | query | string (uuid) or null | No |
| GET | `/api/v1/resources` | `search` | query | string or null | No |
| GET | `/api/v1/resources` | `category` | query | ResourceCategory or null | No |
| GET | `/api/v1/resources` | `status` | query | ResourceStatus or null | No |
| GET | `/api/v1/resources` | `location` | query | string or null | No |
| GET | `/api/v1/resources` | `includeArchived` | query | boolean | No |
| GET | `/api/v1/resources` | `sortBy` | query | string | No |
| GET | `/api/v1/resources` | `sortOrder` | query | string | No |
| GET | `/api/v1/resources` | `page` | query | integer | No |
| GET | `/api/v1/resources` | `limit` | query | integer | No |
| GET | `/api/v1/resources/{resource_id}` | `resource_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/resources/{resource_id}` | `resource_id` | path | string (uuid) | Yes |
| DELETE | `/api/v1/resources/{resource_id}` | `resource_id` | path | string (uuid) | Yes |
| GET | `/api/v1/resources/{resource_id}/availability` | `resource_id` | path | string (uuid) | Yes |
| PATCH | `/api/v1/resources/{resource_id}/availability` | `resource_id` | path | string (uuid) | Yes |
| GET | `/api/v1/resources/{resource_id}/availability/history` | `resource_id` | path | string (uuid) | Yes |
| POST | `/api/v1/resources/{resource_id}/allocations` | `resource_id` | path | string (uuid) | Yes |
| GET | `/api/v1/resources/{resource_id}/allocations` | `resource_id` | path | string (uuid) | Yes |
| GET | `/api/v1/allocations` | `resourceId` | query | string (uuid) or null | No |
| GET | `/api/v1/allocations` | `assigneeType` | query | AssigneeType or null | No |
| GET | `/api/v1/allocations` | `assigneeId` | query | string (uuid) or null | No |
| GET | `/api/v1/allocations` | `status` | query | AllocationStatus or null | No |
| GET | `/api/v1/allocations` | `sortOrder` | query | string | No |
| GET | `/api/v1/allocations` | `page` | query | integer | No |
| GET | `/api/v1/allocations` | `limit` | query | integer | No |
| GET | `/api/v1/allocations/{allocation_id}` | `allocation_id` | path | string (uuid) | Yes |
| POST | `/api/v1/allocations/{allocation_id}/return` | `allocation_id` | path | string (uuid) | Yes |
| POST | `/api/v1/allocations/{allocation_id}/transfer` | `allocation_id` | path | string (uuid) | Yes |
| POST | `/api/v1/allocations/{allocation_id}/reallocate` | `allocation_id` | path | string (uuid) | Yes |

## Response examples and implementation notes

Authentication login and MFA verification return the LoginResponse fields: next_step, challenge_id, access_token, refresh_token, token_type and expires_in. During MFA challenge, access_token and refresh_token are null. Do not call protected business APIs until MFA verification has issued an access token.
Company/Admin/HR/Resources business responses generally use success=true and data containing a record, array or page. The exact fields are in the declared response model index or the operation's Swagger example. Do not use one global response decoder for Auth, binary logo, and HTTP 204 operations.
Do not hardcode user role -> action mappings in the frontend. The backend can change tenant role grants on the next request. A separate effective-access discovery contract is needed for exact action-level menu visibility; until then use module entitlements for top-level business tabs and handle action-level 403 cleanly.

