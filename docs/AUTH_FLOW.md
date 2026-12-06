# Authentication flows

How Cinema Auth Lab implements each flow, and how the backend behaves. Diagrams
show the frontend (`FE`), backend (`BE`) and Mailpit.

## 1. Application bootstrap

On load the app tries to restore a session from the HttpOnly refresh cookie. No
access token is ever persisted.

```mermaid
sequenceDiagram
    participant FE as React (AuthProvider)
    participant BE as Backend
    FE->>BE: GET /auth/csrf
    BE-->>FE: 200 {headerName, token} + XSRF-TOKEN cookie
    FE->>BE: POST /auth/refresh (CSRF header + refresh cookie)
    alt valid refresh cookie
        BE-->>FE: 200 AuthResponse + rotated refresh cookie
        FE->>FE: store access token in memory, set user/status
    else no/invalid session
        BE-->>FE: 401
        FE->>FE: unauthenticated (no error toast on first load)
    end
```

The bootstrap runs once (`bootstrapped` ref) to avoid duplicate refresh calls
under React StrictMode.

## 2. Login

```mermaid
sequenceDiagram
    participant User
    participant FE as React
    participant BE as Backend
    User->>FE: submit email + password
    FE->>BE: POST /auth/login (CSRF-exempt)
    alt verified + valid credentials
        BE-->>FE: 200 AuthResponse + HttpOnly refresh cookie
        FE->>FE: tokenStore.setSession(accessToken), set user
    else unverified
        BE-->>FE: 403 "Email verification required"
        FE->>User: show verification guidance
    else invalid credentials
        BE-->>FE: 401 generic message
    end
```

The access JWT is kept in a module-scoped variable. `user`/`expiresAt` are
derived from the response; expiration also comes from the JWT `exp` claim.

## 3. Authenticated request and refresh

`apiClient` attaches the bearer token. On `401` it retries **idempotent**
requests once after a single-flight refresh. It never retries on `403`.

```mermaid
sequenceDiagram
    participant FE as Axios apiClient
    participant BE as Backend
    FE->>BE: GET /users/me (Bearer)
    alt token valid
        BE-->>FE: 200
    else 401
        FE->>BE: GET /auth/csrf
        BE-->>FE: token + cookie
        FE->>BE: POST /auth/refresh (CSRF + cookie)
        alt refresh success
            BE-->>FE: 200 AuthResponse (rotated)
            FE->>BE: retry GET /users/me (new Bearer)
            BE-->>FE: 200
        else refresh fails
            BE-->>FE: 401
            FE->>FE: clear session, show expiry toast
        end
    end
```

Single-flight:

- Concurrent callers share one `refreshInFlight` promise.
- Exactly one `POST /auth/refresh` is sent for a burst of 401s or manual
  refreshes.
- Test `TOKEN-002` asserts three concurrent callers produce one network refresh.

Automatic refresh:

- A timer fires about 60 seconds before `exp` (minimum 5 seconds).
- On non-401 refresh failure it retries after 15 seconds.
- On 401 it clears the session.

## 4. Logout

```mermaid
sequenceDiagram
    participant User
    participant FE as React
    participant BE as Backend
    User->>FE: Sign out
    FE->>BE: GET /auth/csrf
    FE->>BE: POST /auth/logout (CSRF + refresh cookie)
    BE-->>FE: 204 (refresh family revoked)
    FE->>FE: clear in-memory access token + user
```

Because access tokens are stateless JWTs, an already-issued token still works
against `/users/me` until it expires. This is asserted by `LOGOUT-001`.

`POST /auth/logout-all` additionally requires the bearer token and revokes every
refresh family for the user.

## 5. Registration and verification

```mermaid
sequenceDiagram
    participant User
    participant FE as React
    participant BE as Backend
    participant MP as Mailpit
    User->>FE: submit registration form
    FE->>BE: POST /auth/register
    BE-->>FE: 201 UserResponse
    BE->>MP: verification email with 43-char token
    User->>MP: open inbox
    User->>FE: paste token (or use test suite)
    FE->>BE: GET /auth/csrf
    FE->>BE: POST /auth/verify-email (CSRF)
    BE-->>FE: 200 verified
    User->>FE: login again
    FE->>BE: POST /auth/login
    BE-->>FE: 200 AuthResponse
```

The verification token is single-use and expiring. The test suite reads it from
Mailpit automatically when available (`VERIFY-002`).

## 6. Password recovery

```mermaid
sequenceDiagram
    participant FE as React
    participant BE as Backend
    participant MP as Mailpit
    FE->>BE: POST /auth/forgot-password (CSRF)
    BE-->>FE: 200 neutral response
    BE->>MP: reset email with 43-char token
    FE->>MP: read token (manual or test suite)
    FE->>BE: POST /auth/reset-password (token, new password, CSRF)
    BE-->>FE: 200
    FE->>BE: POST /auth/login (old password)
    BE-->>FE: 401
    FE->>BE: POST /auth/login (new password)
    BE-->>FE: 200
```

Resetting a password revokes all refresh sessions for that account. Reset
tokens are hashed at rest, expire (15 min default), and cannot be reused.

## 7. CSRF handling in the client

- `csrfManager` caches the header name and token from `GET /auth/csrf`.
- The request interceptor adds the header only to non-safe `/auth/*` methods
  that are not exempt.
- Login and register are explicitly exempt.
- The CSRF lab compares missing, invalid and valid headers against the real
  backend (`403`, `403`, `200`/`401`).

## 8. Failure and edge cases

- Backend unreachable → health card shows DOWN; requests surface a network
  error; no fake success.
- Unverified login → `403` guidance instead of a session.
- A safe request with an expired token can trigger one refresh. Refresh HTTP 401 clears the session. Other refresh failures surface without automatic retry.
- 403 from authorization → no refresh is attempted (role is not a token issue).
- Unsafe tests disabled → destructive cases are auto-skipped with a reason.
- Non-fabricable checks (real expired JWT, raw refresh replay, multiple cookie
  jars) → skipped with an explanation.


Browser Web Locks serialize cookie operations across tabs where supported. The fallback serializes within a single tab. BroadcastChannel signals successful sign-in, sign-out and password change to other tabs without sharing any credentials. Logout-all requires the bearer token and an active refresh cookie for the same subject. It increments the account token version and revokes all refresh sessions.
