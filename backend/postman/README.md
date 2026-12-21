# Pixtron Resources Postman verification

Import `Pixtron_Resources_Live.postman_collection.json` into Postman. The collection contains disposable setup requests, the Resources lifecycle, audit checks, and optional access-denial checks. It does not contain credentials, MFA codes, invitation links, or tokens.

## Prepare

1. Confirm the backend is running at `http://127.0.0.1:8000`. Do not restart it just for this collection: in-memory records would be lost.
2. Set the collection variables `run_id` (a new short alphanumeric value), `start_date`, and `expiry_date` (UTC dates in `YYYY-MM-DD` format; include today in the interval). Leave `base_url` at its local default unless the server uses another address.
3. Enter `super_email`, `super_password`, `super_mfa_code`, `company_admin_email`, `company_admin_password`, and `company_mfa_code` in a **local Postman environment** as secret variables. Use a Gmail alias you control for `company_admin_email`. Do not export that environment or save secrets in the collection. Refresh MFA codes immediately before the corresponding request.
4. Ensure real SMTP delivery is configured. The collection never uses the mock outbox.

## Run

1. Run folder **1** through the Collection Runner. If `hr` or `resources` is already registered, skip its registration request; the registry list request captures the existing IDs. The folder creates a plan with both entitlements, a disposable company, and activates it. Activation sends the real invitation. Save the returned company ID locally if needed.
2. Open the invitation email yourself. Use `POST /api/v1/auth/password/setup` with the invitation token and a new password. Keep the token out of Postman exports and chat. Log in as Company Admin. If login returns `mfa_enrollment`, call `POST /api/v1/auth/mfa/enroll` with the challenge ID, add the provisioning key to your authenticator, then verify with `POST /api/v1/auth/mfa/verify`. The collection's folder **2** login/verify pair is for an account whose MFA is already enrolled.
3. Run folders **2 and 3 together in one Collection Runner execution**. This captures the Company Admin access token and new HR employee UUID in temporary run variables, creates a disposable asset, verifies availability and allocation, returns it, reads audit/history, and archives it. The HR employee record used here has no login account and sends no employee email.
4. Folder **4** is optional. Supply `other_tenant_resource_id` from a separate disposable tenant and an `ordinary_token` obtained through normal login and MFA. Run only after those prerequisites exist.

Temporary access tokens are set with `pm.variables.set` for the current collection run. They are not written into the collection or environment. Postman can still display request and response data in its local history; keep that history private and clear it when finished. If the server restarts, create a new `run_id` and repeat the setup because repositories are in memory.

The collection verifies API responses but cannot read invitation emails or generate TOTP codes. A failed assertion identifies the request to inspect; it does not change backend behavior.
