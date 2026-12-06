# Cinema Auth Lab integration report

The frontend already had a React dashboard, reusable UI, an Axios client, memory-only token storage, a Vite reverse proxy, and a 28-case API test catalog. The integration extends those components. No backend files were changed.

The audit covered SecurityConfig, CorsConfig, AuthController, PasswordResetController, EmailVerificationController, ChangePasswordController, UserController, UserProfileController, their DTOs and services, JWT validation, refresh rotation, controller advice, Redis rate limiting, and dev/staging/prod configuration. The principal contract corrections involve the bearer-only users chain, logout-all cookie ownership, dev-only email endpoints, admin DTO fields, and account-version invalidation. All 18 routes are in the [API contract](AUTH_API_CONTRACT.md).

## Files

| Area | Files |
| --- | --- |
| Client and session | src/api/{axios,auth.api,user.api}.ts, src/contexts/AuthContext.tsx, src/utils/tokenStore.ts, src/services/authSessionLock.ts, src/types/{auth,user}.types.ts |
| Account and admin | src/pages/{ProfilePage,ChangePasswordPage,AdminUsersPage,SessionPage}.tsx |
| Recovery and environment | src/pages/{VerifyEmailPage,ForgotPasswordPage,ResetPasswordPage,ResendVerificationPage,SettingsPage}.tsx, src/hooks/useRecoveryLink.ts, src/schemas/auth.schemas.ts, src/services/mailpit.service.ts, src/config/env.ts, vite.config.ts, index.html |
| Navigation and diagnostics | src/routes/AppRoutes.tsx, src/layouts/DashboardLayout.tsx, src/pages/{DashboardPage,JwtPage,AuthorizationPage,CsrfTestingPage,RateLimitingPage,ApiLogsPage}.tsx, src/services/rateCooldown.ts, src/utils/{errors,sanitize}.ts |
| Tests | src/pages/TestSuitePage.tsx, src/services/{authTestSuite,rateCooldown.test}.ts, src/utils/sanitize.test.ts |
| Docs | README.md, docs/{AUTH_API_CONTRACT,INTEGRATION_REPORT,AUTH_FLOW,TEST_CASES}.md |

## Security and session behavior

Access tokens are kept in memory. Browser Web Locks serialize cookie-backed auth operations across tabs when supported. The fallback serializes operations within one tab. BroadcastChannel sends a session-change signal without sharing credentials. A protected safe request can refresh once after HTTP 401. Unsafe mutations are never replayed. HTTP 429 and 503 receive no automatic retry. Observed Retry-After values block further requests to the same endpoint until the local deadline.

The Inspector sanitizes serialized request bodies, response fields, headers and query strings. Recovery links replace the URL after capturing the token in component memory. Admin role and status mutations and logout-all require confirmation. Batch test runs skip state-changing cases. Individual state-changing cases require a signed-out, explicitly enabled local development browser profile with disposable fixtures.

## Live evidence

A direct HTTP harness completed 34 requests against the local backend and Mailpit, including four Mailpit reads. The development request came through an available Docker network path. The first smoke attempt reached registration and Mailpit but received 403 at verification because the handwritten harness omitted the hyphenated CSRF cookie. The corrected harness supplied it and completed the flow.

| Live flow | Observed result |
| --- | --- |
| Health and CSRF | Health 200 with UP. Bootstrap 200 with masked token and XSRF-TOKEN cookie |
| Register, verification, login | Register 201 with CUSTOMER role. Unverified login 403. Mailpit message located. Verify 200. Login 200 |
| Profile | GET 200 with registered user ID. PATCH 200. Subsequent GET 200 with persisted name |
| Admin access boundaries | GET /users returned 401 anonymously and 403 as CUSTOMER |
| Refresh | 200 with a rotated refresh cookie. Observed HttpOnly, SameSite=Strict and Path=/api/v1/auth |
| Change password | 204. Old JWT and refresh returned 401. Login with new password returned 200 |
| Ordinary logout | 204. Previous access JWT still authorized GET /users/me with 200 |
| Logout-all | 204. Previous JWT rejected with 401 |
| Recovery | Forgot 200. Mailpit message located. Reset 200. Login with reset password 200. Final logout 204 |
| CSRF and resend | Refresh with missing or invalid CSRF header returned 403. Valid header without a session returned 401. Resend returned the generic 200 message |

Vitest passed 39 tests in nine files. The standard and staging builds passed. Lint exited successfully with three warnings. These results are separate from the direct HTTP checks. The 276 backend unit tests were reported by the requester and were not rerun or included in frontend totals.

## Remaining verification and backend limits

- Positive ADMIN list/detail, status and role mutations, and STAFF behavior require designated disposable fixtures. The admin mutation catalog entries explicitly skip and point to manual checks.
- HTTP 429 and Redis failure were not induced. Retry-After parsing is covered by local tests. The lab can sample one confirmed refresh in explicitly enabled development and shows observed responses.
- Admin creation date is unavailable from AdminUserResponse. The table uses its actual fields and details show emailVerifiedAt when present.
- The backend has no session inventory API. Browsers without Web Locks have per-tab refresh serialization.
- Browser end-to-end and staging live checks remain open. The workspace blocked Vite from listening on localhost:5173 with EPERM. Direct HTTP evidence does not establish browser proxy behavior. The build reports a bundle size advisory.

## Run locally and configure staging

| Mode | Command | API target | Email |
| --- | --- | --- | --- |
| Development | `npm run dev` | `http://localhost:8080/api/v1` | Local Mailpit at `http://localhost:8025` |
| Staging | `npm run dev:staging` | `https://cinema-ticket-booking-api.onrender.com/api/v1` | Mailpit, verification, and recovery disabled |

The browser uses the relative `/api/v1` base URL in both modes. Vite loads
`.env.development` or `.env.staging` and preserves the path and upstream TLS
verification. Local development uses `localhost` and staging uses `staging.localhost`.
Use a separate staging browser profile and staging-only credentials. For browser
Secure cookie verification, set `LOCAL_HTTPS_CERT` and `LOCAL_HTTPS_KEY` to the
trusted certificate and key paths for `staging.localhost` in `.env.staging.local`,
then open `https://staging.localhost:5173`.

For a hosted staging frontend, run `npm run build:staging` and serve `dist/`
over HTTPS. Configure that same public origin to forward `/api/v1` to
Render before applying the SPA history fallback. Preserve methods, bodies,
paths, bearer and CSRF headers, Cookie, Set-Cookie, and Retry-After. Validate
upstream TLS and avoid caching authenticated API responses. The built-in Vite
proxy serves local integration only. The backend source sets
`allowCredentials(false)`; direct cross-origin browser requests therefore
cannot provide the required cookie flow. If Spring rejects a forwarded Origin,
include the exact approved frontend origin (including scheme and port) in
`CORS_ALLOWED_ORIGINS`. Confirm the deployed backend runs the staging profile
and uses `COOKIE_SECURE=true` for HTTPS refresh cookies.

### Cookie and CSRF expectations from backend source

- The refresh cookie omits Domain, so it is host-only. It uses HttpOnly,
  SameSite=Strict, and Path=/api/v1/auth. Secure is controlled by
  `COOKIE_SECURE`. The Vite proxy passes Set-Cookie through unchanged.
- GET `/api/v1/auth/csrf` issues the CSRF cookie and returns a masked token for
  `X-XSRF-TOKEN`. Spring requires the pair on auth POSTs other than login and
  registration. Logout-all also requires the access JWT and refresh cookie.
  The profile and admin APIs use bearer authorization.
- Verify the delivered attributes and cookie rejection reason in browser DevTools,
  then check refresh rotation across reload and logout with a disposable session.
  Keep raw cookie and token values out of screenshots and reports.

### Staging verification

| Check | Outcome |
| --- | --- |
| OpenAPI, Swagger UI, and health | Remote browser tooling could not open the deployed URLs. Direct curl to health and OpenAPI returned exit 6 (hostname resolution failed) with no HTTP response. Contract review used the local backend checkout. |
| Resolved Vite config | Both modes passed target, prefix, TLS verification, and Mailpit checks without opening a listener. |
| Local Vite listener | `npm run dev:staging` loaded the staging mode. The workspace denied binding to 127.0.0.1:5173 with EPERM. |
| Login, profile, admin, refresh, CSRF, and logout | Skipped. Live access and disposable staging credentials were unavailable. Cookie compatibility remains source-based. |
| Redis rate limiting | Shared staging was not load-tested. Local tests cover Retry-After parsing. |
| Builds and lint | Standard and staging builds passed with Vite’s chunk-size advisory. Lint passed with three warnings. |

### Frontend files for staging integration

- Added `.env.development`, `.env.staging`, and `src/hooks/useRateCooldown.ts`.
- Updated configuration in `.env.example`, `.gitignore`, `package.json`, `vite.config.ts`, and `src/config/env.ts`.
- Updated the API layer in `src/api/axios.ts`, `src/api/auth.api.ts`, `src/api/csrf.api.ts`, `src/api/user.api.ts`, `src/types/auth.types.ts`, `src/utils/errors.ts`, and `src/utils/sanitize.ts`.
- Updated health, cooldown, and test evidence in `src/services/health.service.ts`, `src/services/rateCooldown.ts`, `src/services/authTestSuite.ts`, `src/stores/testRunStore.ts`, and `src/utils/sanitize.test.ts`.
- Updated the existing shell and pages in `src/layouts/DashboardLayout.tsx` and `src/pages/{AdminUsers,Dashboard,Register,ResendVerification,Session,Settings}Page.tsx`, plus `src/components/forms/{ForgotPassword,Login,Register,ResetPassword,VerifyEmail}Form.tsx`.
- Updated `README.md`, `agent_guide.md`, and this report.
