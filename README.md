# Cinema Auth Lab

A contract-driven authentication and authorization testing console for the
**Cinema Ticket Booking System** Spring Boot backend.

The app exercises the real API — registration, email verification, login,
refresh rotation, logout, password recovery, CSRF protection and role-based
authorization. It never fabricates JWTs, admin tokens or successful responses.
If a check cannot be performed safely from a browser, it is reported as
**skipped** with an explicit reason.

## Stack

- React 19 + TypeScript (strict)
- Vite 8 (same-origin dev proxy)
- Tailwind CSS 4
- React Router 7
- Axios (centralized clients + interceptors)
- React Hook Form + Zod
- Vitest + Testing Library
- Sonner, Lucide

## Quick start

Prerequisites:

- Node.js 20+ (verified with Node 24)
- Cinema backend running at `http://localhost:8080/api/v1`
- PostgreSQL and Redis for the backend
- Mailpit at `http://localhost:8025` for verification/reset email tests

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

The frontend defaults to `VITE_API_BASE_URL=/api/v1` and uses the Vite proxy, so
cookies and CSRF headers are same-origin. This is required because the backend
currently sets CORS `allowCredentials(false)`; see
[`docs/INTEGRATION_REPORT.md`](docs/INTEGRATION_REPORT.md).

## Staging

```bash
npm run dev:staging
```

Stop the development server first so staging can use port 5173. Open
`http://staging.localhost:5173` in a separate browser profile and use staging-only
credentials. The staging hostname isolates host-only cookies and browser storage
from `localhost`. The dashboard should show **STAGING** and the Render backend URL.
Staging includes email verification and password recovery via the backend mail
provider. Mailpit runs only in local development. Verification is optional in
staging. Use the resend form to request a verification link.

Vercel builds the staging bundle and proxies `/api/v1/**` to Render on the
same origin. Configure `VITE_EMAIL_AUTH_ENABLED=false` before building to
disable the email pages. Staging email links should point to the deployed
frontend at `/verify-email?token=…` or `/reset-password?token=…`.

For HTTPS and Secure cookie verification, set `LOCAL_HTTPS_CERT` and
`LOCAL_HTTPS_KEY` in `.env.staging.local` to the paths of a locally trusted
certificate for `staging.localhost` and its private key. Restart Vite and open
`https://staging.localhost:5173`. See the
[integration report](docs/INTEGRATION_REPORT.md) for cookie and hosting details.

Compare direct and proxied health when diagnosing a gateway error.

```bash
curl -i https://cinema-ticket-booking-api.onrender.com/api/v1/health
curl -i http://staging.localhost:5173/api/v1/health
```

Use the HTTPS frontend URL for the second request if local HTTPS is configured.
If direct health works and the proxy fails, check the Vite terminal for upstream
DNS, connection, or certificate errors.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port 5173 |
| `npm run dev:staging` | Start the local frontend with the Render API proxy |
| `npm run build:staging` | Type-check and build frontend assets for staging |
| `npm run build` | Type-check and build for production |
| `npm run typecheck` | Run the TypeScript project build |
| `npm run lint` | Run Oxlint |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:coverage` | Run tests with V8 coverage |
| `npm run preview` | Preview the production build |

## Environment

The checked-in `.env.development` and `.env.staging` files provide mode defaults.
Put local overrides in `.env.development.local` or `.env.staging.local`. See
[.env.example](.env.example) for optional settings.

| Variable | Default | Notes |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api/v1` | Keep relative to use the same-origin proxy |
| `VITE_APP_NAME` | `Cinema Auth Lab` | Display name |
| `VITE_APP_ENV` | `development` | `production` disables unsafe tests |
| `VITE_MAILPIT_URL` | `/mailpit` | Proxied Mailpit API and UI |
| `VITE_ALLOW_UNSAFE_TESTS` | unset | Opt in only for local development with a separate browser profile |
| `VITE_PROXY_TARGET` | Mode-specific | Local backend in development, Render in staging |
| `VITE_EMAIL_AUTH_ENABLED` | true in development and staging | Enable email verification and password recovery pages |
| `VITE_API_TIMEOUT_MS` | 20000 locally, 60000 in staging | API timeout in milliseconds |
| `VITE_MAILPIT_TARGET` | `http://localhost:8025` | Dev proxy Mailpit target |

Vite proxies:

- `/api/v1` → `VITE_PROXY_TARGET` with the path preserved
- `/mailpit` → `VITE_MAILPIT_TARGET` (default `http://localhost:8025`, prefix stripped)

## What you can test

- **Registration** — 201 UserResponse, field validation, duplicate email 409.
- **Email verification** — real 43-character tokens read from Mailpit.
- **Login** — invalid credentials 401, unverified 403, valid AuthResponse.
- **Session & tokens** — in-memory access JWT, live expiry countdown,
  single-flight refresh, rotation, logout and logout-all.
- **CSRF lab** — missing/invalid/valid header behavior on protected mutations.
- **Authorization lab** — anonymous, invalid token, authenticated and role-gated
  calls, plus the endpoint/role matrix.
- **Password recovery** — forgot-password, real reset token, old/new password
  verification, token reuse rejection.
- **Account and admin** — profile name, password changes, and admin user management.
- **Rate limiting** — development policy and observed cooldowns.
- **API inspector** — sanitized request/response logs with filters.
- **Interactive test suite** — 34 cases with safety gates and persisted
  status summaries.

## Security model

- Access tokens live **only in memory** (`tokenStore`); never localStorage or
  sessionStorage.
- Refresh tokens are HttpOnly, SameSite=Strict cookies scoped to
  `/api/v1/auth`; JavaScript cannot read them.
- CSRF uses the backend token/cookie pair (`X-XSRF-TOKEN`).
- Logging sanitizes authorization/cookie headers, token fields, JWTs and
  sensitive query parameters.
- Destructive tests require explicit confirmation and only use generated test
  accounts.
- No token replay, password brute force or real-user mutation is attempted.

See [`docs/SECURITY.md`](docs/SECURITY.md) for details.

## Documentation

- [`docs/AUTH_API_CONTRACT.md`](docs/AUTH_API_CONTRACT.md) — endpoints, payloads,
  status codes, cookies and roles
- [`docs/AUTH_FLOW.md`](docs/AUTH_FLOW.md) — bootstrap, login, refresh, logout,
  verification and reset flows
- [`docs/TEST_CASES.md`](docs/TEST_CASES.md) — the interactive test catalog
- [`docs/SECURITY.md`](docs/SECURITY.md) — threat model and safety decisions
- [`docs/INTEGRATION_REPORT.md`](docs/INTEGRATION_REPORT.md) — verification
  results, issues and recommendations

## Project structure

```
src/
  api/          Axios clients, auth/CSRF/user services
  components/   UI primitives and auth forms
  config/       Environment and safety helpers
  contexts/     Auth and theme providers
  hooks/        Auth, CSRF, countdown, logs, results
  layouts/      Dashboard shell
  pages/        All labs and auth pages
  routes/       Route guards and route table
  schemas/      Zod form schemas
  services/     Test catalog, CSRF manager, health, Mailpit
  stores/       In-memory API logs, test results, test accounts
  utils/        JWT, sanitization, errors, formatting
  tests/        Vitest setup
docs/           Contract, flows, test cases, security, report
```

## Backend assumptions

- Base path: `/api/v1`
- Roles: `ADMIN`, `STAFF`, `CUSTOMER` (there is no `USER` role)
- `UserResponse` does **not** expose `emailVerified`
- There is no session-list or token-introspection endpoint
- Email verification is enforced at runtime in the verified environment
- Refresh cookie is HttpOnly and not readable from JavaScript
