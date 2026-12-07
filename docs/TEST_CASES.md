# Interactive test catalog

The test suite (`/test-suite`) runs 34 cases against the real backend.
Results are status summaries persisted in localStorage; full observed evidence
lives in the page for the current session.

Legend:

- **Safe** — no backend state is created or changed.
- **Destructive** — creates an account, sends email, rotates cookies or changes
  a generated test password. Requires explicit confirmation.
- **Skipped** — the check cannot be performed honestly from a browser.

## Connectivity

| ID | Case | Safety | Expected |
| --- | --- | --- | --- |
| `CONN-001` | Backend health check | Safe | HTTP 200 with `status: UP` |

## Registration

| ID | Case | Safety | Expected |
| --- | --- | --- | --- |
| `REG-001` | Registration validation | Destructive | HTTP 400 for a password under 8 chars |
| `REG-002` | Valid registration | Destructive | HTTP 201 with UserResponse (`CUSTOMER`, enabled) |
| `REG-003` | Duplicate email | Destructive | HTTP 409 for the same email again |

## Staging email links

Use a dedicated staging account and an inbox you control to exercise
delivery and link redemption. Request verification explicitly through the
resend form. Open the verification or reset link and confirm the token is
removed from the address bar. After a successful reset, confirm sign-in
is required and use the new password. Request a new link if the old one
was used, expired, or superseded.

The automated inbox checks below use local Mailpit.

## Email verification

| ID | Case | Safety | Expected |
| --- | --- | --- | --- |
| `VERIFY-001` | Login before verification | Destructive | HTTP 403 when verification is enforced; 200 if not |
| `VERIFY-002` | Email verification | Destructive | HTTP 200 after consuming the Mailpit token |

## Login

| ID | Case | Safety | Expected |
| --- | --- | --- | --- |
| `LOGIN-001` | Invalid credentials | Destructive | HTTP 401 with a generic error |
| `LOGIN-002` | Valid login | Destructive | HTTP 200 with Bearer token, `expiresIn`, UserResponse |

## Session & tokens

| ID | Case | Safety | Expected |
| --- | --- | --- | --- |
| `TOKEN-001` | Token refresh and rotation | Destructive | HTTP 200 with a changed access-token `jti` |
| `TOKEN-002` | Concurrent refresh single-flight | Destructive | 3 concurrent callers → 1 `POST /auth/refresh`, shared token |
| `SESSION-001` | Session expiration | Skipped | Needs a real expired signed JWT; no fabrication |
| `SESSION-002` | Multiple independent sessions | Skipped | Requires separate cookie jars |
| `SESSION-003` | Refresh token reuse detection | Skipped | Raw refresh token is HttpOnly and unreadable |

## Authorization

| ID | Case | Safety | Expected |
| --- | --- | --- | --- |
| `AUTHZ-001` | Public catalog (anonymous) | Safe | HTTP 200 on `GET /movies` |
| `AUTHZ-002` | Missing authorization header | Safe | HTTP 401 on `GET /users/me` |
| `AUTHZ-003` | Invalid bearer token | Safe | HTTP 401 |
| `AUTHZ-004` | Expired bearer token | Safe | HTTP 401, or skipped without a real expired token |
| `AUTHZ-005` | Insufficient permissions (CUSTOMER/STAFF) | Safe | HTTP 403 on the ADMIN probe |
| `AUTHZ-006` | CUSTOMER denied ADMIN endpoint | Destructive | HTTP 403 with a real CUSTOMER token |
| `USER-001` | Current user retrieval | Destructive | HTTP 200 with the same account identity |

## CSRF

| ID | Case | Safety | Expected |
| --- | --- | --- | --- |
| `CSRF-001` | CSRF protection without header | Destructive | HTTP 403 |
| `CSRF-002` | CSRF protection with invalid header | Destructive | HTTP 403 |

## Password recovery

| ID | Case | Safety | Expected |
| --- | --- | --- | --- |
| `RESET-001` | Password recovery request | Destructive | HTTP 200 neutral response; token retrievable |
| `RESET-002` | Password reset | Destructive | 200 reset → old password 401 → new password 200 |
| `RESET-003` | Reset token reuse | Destructive | HTTP 400 |

## Logout

| ID | Case | Safety | Expected |
| --- | --- | --- | --- |
| `LOGOUT-001` | Logout current session | Destructive | 204 logout → old JWT still 200 → refresh 401 |
| `LOGOUT-002` | Refresh after logout | Destructive | HTTP 401 |
| `LOGOUT-003` | Logout all sessions | Destructive | 204 → subsequent refresh 401 |

## Added cases

| ID | Case | Expected |
| --- | --- | --- |
| PROFILE-001 | Update disposable profile name | PATCH and GET 200 with matching identity and name |
| PASSWORD-001 | Reject password reuse | 400 for the disposable fixture |
| ADMIN-001 | Query one account page and detail | 200 with page metadata and matching detail identity |
| ADMIN-002 | Change account status | Manual with designated fixtures, otherwise skipped |
| ADMIN-003 | Change customer or staff role | Manual with designated fixtures, otherwise skipped |
| RATE-001 | Check observed Retry-After | A recorded auth 429 with a positive numeric header |

## Running the suite

Batch runs skip state-changing cases. In a separate signed-out localhost development browser profile, set VITE_ALLOW_UNSAFE_TESTS=true and confirm each state-changing case individually. Use generated disposable accounts. See the [integration report](INTEGRATION_REPORT.md) for independent direct HTTP results.
