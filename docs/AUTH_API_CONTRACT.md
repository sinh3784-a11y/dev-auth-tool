# Cinema authentication API contract

This inventory reflects the current backend controllers, request and response records, security filter chains, token services, exception handlers, and profile configuration. Paths are relative to `/api/v1`. The source audit does not imply that a live request succeeded.

| Method and path | Request fields | Success response | Authentication and role | CSRF | Expected errors | Cookie behavior | Profile |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET /health | — | 200 Health | Public | No | Transport or server failure | — | All |
| GET /auth/csrf | — | 200 CSRF | Public | No | Transport or server failure | Initializes XSRF-TOKEN if needed | Dev, staging |
| POST /auth/register | name, email, password | 201 User | Public, creates CUSTOMER | Exempt | 400, 409, 429, 503 | — | Dev, staging |
| POST /auth/login | email, password | 200 Auth | Public | Exempt | 400, 401, 403, 429, 503 | Sets refresh_token | Dev, staging |
| POST /auth/refresh | — | 200 Auth | Valid refresh cookie | Required | 401, 403, 429, 503 | Rotates on 200, clears on controller 401 | Dev, staging |
| POST /auth/logout | — | 204, empty | Public route. Uses refresh cookie when available | Required | 403 | Revokes available family and clears cookie | Dev, staging |
| POST /auth/logout-all | — | 204, empty | JWT and active refresh cookie belonging to same user. Any signed-in role | Required | 401, 403 | Revokes all user refresh sessions and clears cookie. Controller clears cookie on invalid session | Dev, staging |
| POST /auth/forgot-password | email | 200 Message | Public | Required | 400, 403, 429, 503 | — | Mail-enabled dev, staging |
| POST /auth/reset-password | token, newPassword, confirmPassword | 200 Message | Public with valid reset token | Required | 400, 403, 429, 503 | Revokes sessions in storage | Mail-enabled dev, staging |
| POST /auth/verify-email | token | 200 Message | Public with valid verification token | Required | 400, 403, 429, 503 | — | Mail-enabled dev, staging |
| POST /auth/resend-verification | email | 200 Message | Public | Required | 400, 403, 429, 503 | — | Mail-enabled dev, staging |
| GET /users/me | — | 200 User | JWT, any signed-in role | No | 401, 404 | — | Dev, staging |
| PATCH /users/me | name | 200 User | JWT, any signed-in role | No | 400, 401, 404 | — | Dev, staging |
| PATCH /users/me/password | currentPassword, newPassword, confirmPassword | 204, empty | JWT, any signed-in role | No | 400, 401, 403 | Revokes sessions in storage | Dev, staging |
| GET /users | Query page (default 0), size (default 10, max 100), search (default empty, max 100 characters) | 200 UserPage | JWT, ADMIN | No | 400, 401, 403 | — | Dev, staging |
| GET /users/{id} | Path id | 200 AdminUser | JWT, ADMIN | No | 400, 401, 403, 404 | — | Dev, staging |
| PATCH /users/{id}/status | Path id, enabled | 200 AdminUser | JWT, ADMIN | No | 400, 401, 403, 404, 409 | Disabling revokes target sessions and relevant pending tokens in storage | Dev, staging |
| PATCH /users/{id}/role | Path id, role (CUSTOMER or STAFF) | 200 AdminUser | JWT, ADMIN | No | 400, 401, 403, 404, 409 | A role change revokes target sessions in storage | Dev, staging |

  An email controller with no active mapping can return 404 after the auth filter admits the request. The IP limiter runs before CSRF, so 429 or 503 can take precedence over other outcomes on configured auth routes. Admin endpoints have no dedicated Redis rate-limit policy in this backend. The client still handles upstream 429 or 503.

## Response records

| Record | Fields |
| --- | --- |
| Health | status, service |
| CSRF | headerName, token |
| Auth | accessToken, tokenType, expiresIn (seconds), user (User) |
| User | id, name, email, role, enabled, createdAt |
| AdminUser | id, name, email, role, enabled, emailVerified, emailVerifiedAt |
| UserPage | content (AdminUser array), page, size, totalElements, totalPages, first, last |
| Message | message |

Problem-style errors can include `type`, `title`, `status`, `detail`, `instance`, and validation `errors`. Invalid reset and verification tokens can return a message record. Security filters may return empty error bodies. Invalid credentials and disabled accounts both produce a generic login 401. Email verification required is a distinct 403. Generic forgot/resend 200 responses can include requests suppressed by account quotas and are independent of mailbox delivery.

## Cookies and credential invalidation

- `refresh_token` is HttpOnly, SameSite=Strict, scoped to `/api/v1/auth`, and controlled by `COOKIE_SECURE`. JavaScript receives only the access token. Browser cookie state is inferred from operations.
- `XSRF-TOKEN` uses the backend cookie repository. Send the **masked token from the response body** using the reported header name, normally `X-XSRF-TOKEN`. The browser supplies the cookie.
- The bearer-only dev/staging API chain covers `/users` and does not require CSRF. The separate `/auth/**` chain requires CSRF for unsafe methods except login and register.
- Current-session logout revokes the refresh family. An issued JWT can remain usable until expiration, subject to backend account validation.
- Logout-all, password change/reset, role changes, and status changes increment the affected account's token version when applicable. The backend validates token version and account status on protected requests. The admin status and role services protect ADMIN targets and reject self-modification.
- Prod authorizes only GET /health in the reviewed security configuration. Verification and recovery are available in dev or staging with `app.mail.enabled=true`.
