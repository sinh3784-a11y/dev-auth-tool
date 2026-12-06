# Cinema Auth Lab agent guide

Read [README.md](README.md) for setup and project scope. This repository contains the React and TypeScript frontend for the Cinema Ticket Booking System Spring Boot API.

## Run locally

- Install dependencies with `npm install` and start Vite with `npm run dev`. The app runs at `http://localhost:5173`.
- For live integration, run the backend at `http://localhost:8080` with PostgreSQL and Redis. Email verification and password recovery checks also need local Mailpit at `http://localhost:8025`.
- Use [.env.example](.env.example) as the configuration template. Keep `VITE_API_BASE_URL=/api/v1` for same-origin requests through the Vite proxy so cookies and CSRF headers work as configured.

## Where to make changes

| Area | Start here |
| --- | --- |
| API requests, interceptors, and error handling | `src/api/` and `src/utils/errors.ts` |
| Session lifecycle and access token storage | `src/contexts/AuthContext.tsx`, `src/utils/tokenStore.ts`, and `src/services/authSessionLock.ts` |
| CSRF and environment gates | `src/services/csrfManager.ts` and `src/config/env.ts` |
| Pages, navigation, and route guards | `src/pages/` and `src/routes/` |
| Forms and validation | `src/components/forms/` and `src/schemas/auth.schemas.ts` |
| Interactive test cases and result summaries | `src/services/authTestSuite.ts` and `src/stores/testRunStore.ts` |

## Preserve the API contract

- Check endpoints, response shapes, expected status codes, and roles in the [API contract](docs/AUTH_API_CONTRACT.md). Reuse the centralized Axios clients and follow the [authentication flows](docs/AUTH_FLOW.md) when changing session behavior.
- Keep access tokens in memory and refresh tokens in backend-managed HttpOnly cookies. Preserve centralized CSRF handling and sanitize credentials and tokens before recording requests or responses. See the [security design](docs/SECURITY.md).
- Keep live checks tied to observed API results. Report skipped checks with an explicit reason when prerequisites are unavailable. Preserve the existing local opt-in and explicit confirmation for destructive checks, and use generated test accounts.
- Update the [test catalog](docs/TEST_CASES.md) when interactive behavior changes. Use the [integration report](docs/INTEGRATION_REPORT.md) for prior observations and known backend limits.

## Verify changes

- Run `npm run typecheck`, `npm run lint`, and `npm test` for code changes. Run `npm run build` when changes affect the production bundle or build configuration.
- For live integration changes, record which flows were exercised and which required services were unavailable. Report unit test results and live API results separately.
