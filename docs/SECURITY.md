# Security design and threat model

Cinema Auth Lab is a development/testing console. It is intentionally honest
about what it can and cannot prove from a browser.

## Assets and trust boundaries

| Asset | Handling |
| --- | --- |
| Access JWT | In-memory module variable only |
| Refresh token | Backend HttpOnly cookie; never readable by JS |
| CSRF token | Cached in memory; shown masked in the UI |
| Passwords | Held in form state / in-memory test config; never logged or persisted |
| Test emails | Generated plus-addressed accounts; no real users |
| API logs | Sanitized before storage |

## Token storage

- `tokenStore` is module-scoped: no `localStorage`, no `sessionStorage`, no
  cookies written by the frontend for access tokens.
- A page reload loses the access token by design and restores the session via
  the HttpOnly refresh cookie.
- The UI displays a JWT **fingerprint** (truncated `jti`), never the raw token.
- Decoded claims are shown without rendering the token string.

## CSRF

The backend uses `CookieCsrfTokenRepository`:

- `GET /auth/csrf` returns a masked token in the response and sets `XSRF-TOKEN`.
- Protected mutations require the token in `X-XSRF-TOKEN`.
- Login and register are explicitly exempt.
- The Axios interceptor adds the header only to non-safe, non-exempt `/auth/*`
  requests.
- The CSRF lab proves missing and invalid headers return 403.

## XSS and log sanitization

All logged material passes through `src/utils/sanitize.ts`:

- `Authorization`, `Cookie` and `Set-Cookie` headers are omitted entirely.
- Keys ending in `password`, `authorization`, `cookie`, `secret` or `token` are
  redacted recursively.
- Strings that look like JWTs are replaced with `[REDACTED]`.
- Sensitive query parameters (`token`, `access_token`, `refresh_token`, `csrf`,
  `secret`) are redacted.
- `Bearer …` fragments in text are redacted.

This limits accidental credential leakage through screenshots, exports or the
API inspector.

## CORS and cookie scope

The backend currently configures CORS with `allowCredentials(false)`. A browser
therefore cannot use cross-origin credentialed requests (refresh/CSRF cookies)
against `http://localhost:8080` directly.

The frontend avoids weakening the backend by using a same-origin Vite proxy:

```text
Browser → http://localhost:5173/api/v1 → http://localhost:8080/api/v1
```

Cookies are then same-origin and behave normally. For production, the
recommended fix is backend CORS configuration that allows the real frontend
origin with credentials, combined with `Secure` cookies and HTTPS. Do not set
`allowCredentials(true)` with a wildcard origin.

## Authorization

- Frontend route guards (`ProtectedRoute`, `RoleRoute`) are UX only, not a
  security boundary.
- The authorization lab demonstrates that the backend independently enforces
  `authenticated()` and `hasRole("ADMIN")`.
- Roles are `ADMIN`, `STAFF`, `CUSTOMER`; STAFF does not inherit ADMIN.
- Admin tokens are never fabricated. The UI cannot demonstrate an ADMIN success
  without real ADMIN credentials, and it does not try.

## Destructive test gating

- Destructive tests are clearly labelled and require a confirmation dialog.
- They only target generated, dedicated test accounts.
- `unsafeTestsAllowed()` requires:
  - non-production `VITE_APP_ENV`,
  - `VITE_ALLOW_UNSAFE_TESTS` or development/test mode,
  - a local hostname unless explicitly overridden.
- In a full run, disabled destructive cases are auto-skipped rather than run or
  reported as passed.

## No fabricated evidence

- No client-side JWT signing, no hard-coded admin tokens, no mocked API
  responses for real integration tests.
- A test passes only when the observed HTTP status and payload match the
  contract.
- Checks requiring capabilities the browser does not have are marked **skipped**:
  - genuinely expired signed access token,
  - raw refresh-token replay,
  - two independent cookie jars,
  - server-side session enumeration.

## Known limitations

- No session-list or introspection endpoint exists; session state is inferred
  from refresh behavior.
- `UserResponse` has no `emailVerified`, so verification is inferred from login
  behavior and token consumption.
- A stateless access JWT remains valid after logout until `exp`; the UI asserts
  this rather than pretending otherwise.
- Mailpit integration is development-only. In production, tokens must come from
  a real mailbox or a backend test harness.
- The app must not be deployed as a production authentication UI without
  backend CORS/cookie hardening and additional product security review.

## Reporting

If you find a security issue in the backend contract, document it in
[`INTEGRATION_REPORT.md`](INTEGRATION_REPORT.md) and fix it in the backend rather
than weakening the frontend safeguards.
