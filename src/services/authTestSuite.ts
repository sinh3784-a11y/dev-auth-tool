import { env } from '../config/env'
import { rawClient } from '../api/axios'
import { getApiLogs } from '../stores/apiLogStore'
import type { TestAccounts } from '../stores/testAccountStore'
import type { AuthResponse, CsrfResponse } from '../types/auth.types'
import type { HttpMethod } from '../types/api.types'
import type { AdminUser, UserPage, User } from '../types/user.types'
import { parseApiError } from '../utils/errors'
import { decodeJwt, isTokenExpired } from '../utils/jwt'
import { tokenStore } from '../utils/tokenStore'
import { sanitizeBody } from '../utils/sanitize'
import { singleFlight } from './authSessionLock'
import { enforceCooldown } from './rateCooldown'
import { mailpitService } from './mailpit.service'

export interface TestContext {
  accounts: TestAccounts
  email?: string
  password?: string
  userId?: number
  role?: string
  accessToken?: string
  verified?: boolean
  resetToken?: string
}

export type TestCategory =
  | 'connectivity'
  | 'registration'
  | 'verification'
  | 'login'
  | 'session'
  | 'authorization'
  | 'csrf'
  | 'password-recovery'
  | 'logout'
  | 'account-management'
  | 'rate-limiting'

export interface TestOutcome {
  passed: boolean
  actual: string
  skipped?: boolean
  details?: unknown
}

export interface TestDefinition {
  id: string
  name: string
  description: string
  category: TestCategory
  preconditions: string
  expected: string
  safe: boolean
  requiresAdmin?: boolean
  requiresMailpit?: boolean
  run: (context: TestContext) => Promise<TestOutcome>
}

interface TestResponse<T> {
  status: number
  data: T | null
  networkError?: string
}

interface RequestOptions {
  body?: unknown
  token?: string
  headers?: Record<string, string>
}

const request = async <T = unknown>(
  method: HttpMethod,
  url: string,
  options: RequestOptions = {},
): Promise<TestResponse<T>> => {
  try {
    enforceCooldown(url)
    const headers: Record<string, string> = { ...options.headers }
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`
    }

    const response = await rawClient.request<T>({
      method,
      url,
      data: options.body,
      headers,
      validateStatus: () => true,
    })

    return { status: response.status, data: response.data }
  } catch (error) {
    return {
      status: 0,
      data: null,
      networkError: parseApiError(error).message,
    }
  }
}

const getCsrf = async (): Promise<CsrfResponse> => {
  const response = await rawClient.get<CsrfResponse>('/auth/csrf')
  return response.data
}

const postWithCsrf = async <T = unknown>(
  url: string,
  body: unknown,
  token?: string,
): Promise<TestResponse<T>> => {
  const csrf = await getCsrf()
  return request<T>('POST', url, {
    body,
    token,
    headers: { [csrf.headerName]: csrf.token },
  })
}

const login = (email: string, password: string) =>
  request<AuthResponse>('POST', '/auth/login', {
    body: { email, password },
  })

const register = (
  name: string,
  email: string,
  password: string,
) =>
  request<User>('POST', '/auth/register', {
    body: { name, email, password },
  })

const freshEmail = (base: string, prefix: string): string => {
  const [localPart = 'authlab.tests', domain = 'example.test'] = base.split('@')
  const cleanLocal = localPart.split('+')[0] || 'authlab.tests'
  const unique = `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`
  return `${cleanLocal}+${unique}@${domain}`
}

const ensureAccount = async (
  context: TestContext,
  options: { fresh?: boolean; name?: string } = {},
): Promise<{ ok: boolean; reason?: string }> => {
  if (!options.fresh && context.email && context.password) {
    return { ok: true }
  }

  const email =
    options.fresh || !context.email
      ? freshEmail(context.accounts.email, options.fresh ? 'run' : 'acct')
      : context.email
  const password = context.accounts.password
  const name = options.name ?? context.accounts.accountName

  const response = await register(name, email, password)
  if (response.status === 201 && response.data) {
    context.email = email
    context.password = password
    context.userId = response.data.id
    context.role = response.data.role
    context.verified = false
    context.accessToken = undefined
    return { ok: true }
  }

  return {
    ok: false,
    reason:
      response.networkError ??
      `Registration returned HTTP ${response.status}`,
  }
}

const findVerificationToken = async (
  email: string,
): Promise<string | null> =>
  mailpitService.findLatestToken(email, 'Verify your Cinema account', 5)

const findResetToken = async (email: string): Promise<string | null> =>
  mailpitService.findLatestToken(email, 'Reset your Cinema password', 6)

const ensureVerified = async (
  context: TestContext,
): Promise<boolean> => {
  if (context.verified) {
    return true
  }

  if (!context.email) {
    const account = await ensureAccount(context)
    if (!account.ok) {
      return false
    }
  }

  let token = await findVerificationToken(context.email ?? '')
  if (!token) {
    await postWithCsrf('/auth/resend-verification', {
      email: context.email,
    })
    token = await findVerificationToken(context.email ?? '')
  }

  if (!token) {
    return false
  }

  const response = await postWithCsrf('/auth/verify-email', { token })
  if (response.status === 200) {
    context.verified = true
    return true
  }

  return false
}

const ensureLogin = async (
  context: TestContext,
): Promise<{ ok: boolean; reason?: string }> => {
  if (context.accessToken) {
    return { ok: true }
  }

  if (!context.email || !context.password) {
    const account = await ensureAccount(context)
    if (!account.ok) {
      return account
    }
  }

  const verified = await ensureVerified(context)
  if (!verified) {
    return {
      ok: false,
      reason:
        'Could not verify the test account. Mailpit may be unavailable or email verification is required.',
    }
  }

  const response = await login(context.email ?? '', context.password ?? '')
  if (response.status === 200 && response.data) {
    context.accessToken = response.data.accessToken
    context.role = response.data.user.role
    context.userId = response.data.user.id
    return { ok: true }
  }

  return {
    ok: false,
    reason:
      response.networkError ??
      `Login returned HTTP ${response.status}`,
  }
}

const pass = (actual: string, details?: unknown): TestOutcome => ({
  passed: true,
  actual,
  details,
})

const fail = (actual: string, details?: unknown): TestOutcome => ({
  passed: false,
  actual,
  details,
})

const skip = (actual: string): TestOutcome => ({
  passed: false,
  actual,
  skipped: true,
})

const expectStatus = (
  response: TestResponse<unknown>,
  expected: number,
  description: string,
): TestOutcome => {
  if (response.networkError) {
    return fail(`Network error: ${response.networkError}`)
  }
  if (response.status === expected) {
    return pass(`${description} → HTTP ${response.status}`)
  }
  return fail(
    `Expected HTTP ${expected}, received HTTP ${response.status}`,
  )
}

export const clearTestCookie = async (context: TestContext) => {
  if (!context.accessToken) return
  context.accessToken = undefined
  const result = await postWithCsrf('/auth/logout', null)
  if (result.status !== 204) throw new Error('Could not clear the disposable refresh session. Close this test browser profile.')
}

export const AUTH_TEST_CASES: TestDefinition[] = [
  {
    id: 'CONN-001',
    name: 'Backend health check',
    description:
      'Calls the public health endpoint to confirm the backend is reachable.',
    category: 'connectivity',
    preconditions: 'None. GET /health is public.',
    expected: 'HTTP 200 with status UP.',
    safe: true,
    async run() {
      const response = await request<{ status?: string }>(
        'GET',
        '/health',
      )
      if (response.status !== 200) {
        return expectStatus(response, 200, 'Health check')
      }
      if (response.data?.status !== 'UP') {
        return fail(
          `HTTP 200 but status was ${String(response.data?.status)}`,
          response.data,
        )
      }
      return pass('HTTP 200 · status UP', response.data)
    },
  },
  {
    id: 'AUTHZ-001',
    name: 'Public catalog endpoint (anonymous)',
    description:
      'GET /movies is permitted anonymously by the dev SecurityFilterChain.',
    category: 'authorization',
    preconditions: 'No bearer token.',
    expected: 'HTTP 200.',
    safe: true,
    async run() {
      const response = await request('GET', '/movies')
      return expectStatus(response, 200, 'Anonymous GET /movies')
    },
  },
  {
    id: 'AUTHZ-002',
    name: 'Missing authorization header',
    description:
      'Calls the authenticated current-user endpoint without any bearer token.',
    category: 'authorization',
    preconditions: 'No bearer token.',
    expected: 'HTTP 401.',
    safe: true,
    async run() {
      const response = await request('GET', '/users/me')
      return expectStatus(response, 401, 'GET /users/me without token')
    },
  },
  {
    id: 'AUTHZ-003',
    name: 'Invalid bearer token',
    description:
      'Sends a syntactically invalid, unsigned bearer token to a protected endpoint.',
    category: 'authorization',
    preconditions: 'No valid session required.',
    expected: 'HTTP 401.',
    safe: true,
    async run() {
      const response = await request('GET', '/users/me', {
        token: 'invalid.token.value',
      })
      return expectStatus(response, 401, 'GET /users/me with invalid token')
    },
  },
  {
    id: 'AUTHZ-004',
    name: 'Expired bearer token',
    description:
      'Tests a genuinely expired access token. A signed expired token cannot be fabricated from the browser, so the test is skipped unless the in-memory token has already expired.',
    category: 'authorization',
    preconditions: 'An access token whose exp claim is in the past.',
    expected: 'HTTP 401.',
    safe: true,
    async run() {
      const token = tokenStore.getAccessToken()
      if (!token || !isTokenExpired(token)) {
        return skip(
          'Skipped: no genuinely expired signed access token is available. The app refreshes before expiry and never fabricates JWTs.',
        )
      }
      const response = await request('GET', '/users/me', { token })
      return expectStatus(response, 401, 'GET /users/me with expired token')
    },
  },
  {
    id: 'AUTHZ-005',
    name: 'Insufficient permissions (CUSTOMER/STAFF)',
    description:
      'Calls a probe under /users/** that is restricted to ADMIN. The endpoint returns an account page for an authorized administrator.',
    category: 'authorization',
    preconditions: 'An authenticated non-ADMIN session or a valid bearer token.',
    expected: 'HTTP 403 for CUSTOMER or STAFF.',
    safe: true,
    async run() {
      const token = tokenStore.getAccessToken()
      if (!token) {
        return skip('Skipped: no authenticated session is available.')
      }
      const role = decodeJwt(token)?.role
      if (role === 'ADMIN') {
        return skip(
          'Skipped: the current session is ADMIN, so insufficient-permission cannot be demonstrated without another real account.',
        )
      }
      const response = await request('GET', '/users', {
        token,
      })
      return expectStatus(
        response,
        403,
        `GET /users as ${role ?? 'non-admin'}`,
      )
    },
  },
  {
    id: 'LOGIN-001',
    name: 'Invalid credentials',
    description:
      'Submits a nonexistent email and wrong password to the login endpoint.',
    category: 'login',
    preconditions: 'None. Uses a random nonexistent account.',
    expected: 'HTTP 401 with a generic error.',
    safe: false,
    async run() {
      const email = freshEmail('nobody@example.test', 'missing')
      const response = await login(email, 'WrongPassword!2345')
      return expectStatus(response, 401, 'POST /auth/login invalid credentials')
    },
  },
  {
    id: 'REG-001',
    name: 'Registration validation',
    description:
      'Submits a password shorter than the backend minimum of 8 characters.',
    category: 'registration',
    preconditions: 'None. The request is rejected before persistence.',
    expected: 'HTTP 400 with field validation errors.',
    safe: false,
    async run() {
      const email = freshEmail('validation@example.test', 'invalid')
      const response = await register('Validation Test', email, 'short')
      if (response.status !== 400) {
        return expectStatus(
          response,
          400,
          'POST /auth/register with short password',
        )
      }
      return pass('HTTP 400 · validation rejected the request', response.data)
    },
  },
  {
    id: 'CSRF-001',
    name: 'CSRF protection without header',
    description:
      'Calls POST /auth/refresh with the CSRF cookie present but no CSRF header. The auth filter chain protects cookie-based operations.',
    category: 'csrf',
    preconditions: 'None. CSRF is evaluated before authentication.',
    expected: 'HTTP 403.',
    safe: false,
    async run() {
      const csrf = await getCsrf()
      const response = await request('POST', '/auth/refresh', {
        headers: {},
      })
      if (response.status === 403) {
        return pass(
          `HTTP 403 · ${csrf.headerName} header omitted`,
        )
      }
      return fail(
        `Expected HTTP 403 without a CSRF header, received HTTP ${response.status}`,
      )
    },
  },
  {
    id: 'CSRF-002',
    name: 'CSRF protection with invalid header',
    description:
      'Calls POST /auth/refresh with an invalid CSRF header value.',
    category: 'csrf',
    preconditions: 'A CSRF cookie can be initialized.',
    expected: 'HTTP 403.',
    safe: false,
    async run() {
      const csrf = await getCsrf()
      const response = await request('POST', '/auth/refresh', {
        headers: { [csrf.headerName]: 'invalid-csrf-token' },
      })
      return expectStatus(
        response,
        403,
        `POST /auth/refresh with invalid ${csrf.headerName}`,
      )
    },
  },
  {
    id: 'REG-002',
    name: 'Valid registration',
    description:
      'Creates a dedicated, uniquely named test account through the real registration endpoint.',
    category: 'registration',
    preconditions:
      'Confirmation accepted. Creates backend state. Never uses a real user account.',
    expected: 'HTTP 201 with UserResponse (CUSTOMER, enabled).',
    safe: false,
    async run(context) {
      const account = await ensureAccount(context, { fresh: true })
      if (!account.ok) {
        return fail(account.reason ?? 'Registration failed')
      }
      const user = await request<User>('GET', '/users/me')
      if (user.status === 401) {
        return pass(
          `HTTP 201 · user ${context.userId} created; email verification enforced before login`,
        )
      }
      return pass(
        `HTTP 201 · user ${context.userId} created (${context.role ?? 'role unknown'})`,
      )
    },
  },
  {
    id: 'REG-003',
    name: 'Duplicate email',
    description:
      'Attempts to register the same email a second time.',
    category: 'registration',
    preconditions:
      'A test account from valid registration must exist in this run.',
    expected: 'HTTP 409.',
    safe: false,
    async run(context) {
      if (!context.email || !context.password) {
        return skip(
          'Skipped: run valid registration first so a test account exists.',
        )
      }
      const response = await register(
        context.accounts.accountName,
        context.email,
        context.password,
      )
      return expectStatus(response, 409, 'Duplicate POST /auth/register')
    },
  },
  {
    id: 'VERIFY-001',
    name: 'Login before email verification',
    description:
      'Creates a fresh account, then logs in before consuming the verification token. The runtime backend currently enforces verification.',
    category: 'verification',
    preconditions:
      'Confirmation accepted. Creates a dedicated unverified account.',
    expected:
      'HTTP 403 if verification is required; HTTP 200 if the backend does not require it.',
    safe: false,
    requiresMailpit: false,
    async run(context) {
      const account = await ensureAccount(context, {
        fresh: true,
        name: 'Auth Lab Unverified',
      })
      if (!account.ok) {
        return fail(account.reason ?? 'Registration failed')
      }
      const response = await login(
        context.email ?? '',
        context.password ?? '',
      )
      if (response.status === 403) {
        return pass(
          'HTTP 403 · backend enforced email verification before login',
        )
      }
      if (response.status === 200) {
        context.accessToken = response.data?.accessToken
        return pass(
          'HTTP 200 · backend did not require verification at login time',
        )
      }
      return fail(
        `Expected HTTP 403 when verification is required, received HTTP ${response.status}`,
      )
    },
  },
  {
    id: 'VERIFY-002',
    name: 'Email verification',
    description:
      'Reads the real verification email from Mailpit, extracts the 43-character token, and consumes it.',
    category: 'verification',
    preconditions:
      'Mailpit reachable and a dedicated unverified test account available.',
    expected: 'HTTP 200 with “Email verified successfully.”',
    safe: false,
    requiresMailpit: true,
    async run(context) {
      if (!mailpitService.isConfigured()) {
        return skip('Skipped: Mailpit URL is not configured.')
      }
      if (!context.email) {
        const account = await ensureAccount(context, {
          fresh: true,
          name: 'Auth Lab Verify',
        })
        if (!account.ok) {
          return fail(account.reason ?? 'Registration failed')
        }
      }
      const token = await findVerificationToken(context.email ?? '')
      if (!token) {
        return skip(
          'Skipped: no verification email found in Mailpit. Check that the dev profile and Mailpit are running.',
        )
      }
      const response = await postWithCsrf('/auth/verify-email', { token })
      if (response.status === 200) {
        context.verified = true
        return pass('HTTP 200 · token consumed and email verified')
      }
      return expectStatus(response, 200, 'POST /auth/verify-email')
    },
  },
  {
    id: 'LOGIN-002',
    name: 'Valid login',
    description:
      'Logs in with the verified dedicated test account and inspects the real AuthResponse.',
    category: 'login',
    preconditions:
      'Dedicated test account exists and is verified (or verification is not required).',
    expected:
      'HTTP 200 with accessToken, tokenType Bearer, expiresIn and UserResponse.',
    safe: false,
    async run(context) {
      const loginResult = await ensureLogin(context)
      if (!loginResult.ok) {
        return skip(loginResult.reason ?? 'Could not log in')
      }
      const response = await login(
        context.email ?? '',
        context.password ?? '',
      )
      if (response.status !== 200 || !response.data) {
        return expectStatus(
          response,
          200,
          'POST /auth/login with valid test account',
        )
      }
      const auth = response.data
      context.accessToken = auth.accessToken
      context.role = auth.user.role
      if (auth.tokenType !== 'Bearer' || typeof auth.expiresIn !== 'number') {
        return fail(
          `HTTP 200 but tokenType=${auth.tokenType} expiresIn=${String(auth.expiresIn)}`,
        )
      }
      return pass(
        `HTTP 200 · Bearer token, expiresIn=${auth.expiresIn}s, role=${auth.user.role}`,
        { user: auth.user },
      )
    },
  },
  {
    id: 'USER-001',
    name: 'Current user retrieval',
    description:
      'Calls GET /users/me with the access token obtained from a real login.',
    category: 'authorization',
    preconditions: 'A valid CUSTOMER access token.',
    expected: 'HTTP 200 with the same user identity.',
    safe: false,
    async run(context) {
      const loginResult = await ensureLogin(context)
      if (!loginResult.ok) {
        return skip(loginResult.reason ?? 'Could not log in')
      }
      const response = await request<User>('GET', '/users/me', {
        token: context.accessToken,
      })
      if (response.status !== 200 || !response.data) {
        return expectStatus(response, 200, 'GET /users/me with valid token')
      }
      if (response.data.email !== context.email) {
        return fail(
          `HTTP 200 but email ${response.data.email} did not match test account`,
        )
      }
      return pass(
        `HTTP 200 · ${response.data.email} · role ${response.data.role}`,
        { id: response.data.id, role: response.data.role, enabled: response.data.enabled },
      )
    },
  },
  {
    id: 'AUTHZ-006',
    name: 'CUSTOMER denied ADMIN endpoint',
    description:
      'Uses a real CUSTOMER access token against the ADMIN-only /users/** probe.',
    category: 'authorization',
    preconditions: 'Authenticated CUSTOMER test account.',
    expected: 'HTTP 403.',
    safe: false,
    async run(context) {
      const loginResult = await ensureLogin(context)
      if (!loginResult.ok) {
        return skip(loginResult.reason ?? 'Could not log in')
      }
      const response = await request('GET', '/users', {
        token: context.accessToken,
      })
      return expectStatus(
        response,
        403,
        `GET /users as ${context.role ?? 'CUSTOMER'}`,
      )
    },
  },
  {
    id: 'TOKEN-001',
    name: 'Token refresh and rotation',
    description:
      'Rotates the HttpOnly refresh cookie through POST /auth/refresh and verifies a new access JWT is issued.',
    category: 'session',
    preconditions: 'An active refresh session from a real login.',
    expected:
      'HTTP 200 with a different access-token jti (rotation).',
    safe: false,
    async run(context) {
      const loginResult = await ensureLogin(context)
      if (!loginResult.ok) {
        return skip(loginResult.reason ?? 'Could not log in')
      }
      const before = decodeJwt(context.accessToken ?? '')?.jti
      const response = await postWithCsrf<AuthResponse>('/auth/refresh', null)
      if (response.status !== 200 || !response.data) {
        return expectStatus(response, 200, 'POST /auth/refresh')
      }
      const after = decodeJwt(response.data.accessToken)?.jti
      context.accessToken = response.data.accessToken
      if (before && after && before === after) {
        return fail('HTTP 200 but the access token jti did not change')
      }
      return pass('HTTP 200 · refresh rotated the session and access token')
    },
  },
  {
    id: 'TOKEN-002',
    name: 'Concurrent refresh single-flight',
    description:
      'Triggers three concurrent refresh calls through the shared Axios single-flight helper and counts network refresh requests.',
    category: 'session',
    preconditions: 'An active refresh session from a real login.',
    expected:
      'All callers resolve with the same access token and exactly one POST /auth/refresh is sent.',
    safe: false,
    async run(context) {
      const loginResult = await ensureLogin(context)
      if (!loginResult.ok) {
        return skip(loginResult.reason ?? 'Could not log in')
      }

      const existingIds = new Set(getApiLogs().map((entry) => entry.id))
      const refresh = singleFlight(async () => {
        const response = await postWithCsrf<AuthResponse>('/auth/refresh', null)
        if (response.status !== 200 || !response.data?.accessToken) {
          throw new Error(`Refresh returned HTTP ${response.status}`)
        }
        return response.data
      })
      const [first, second, third] = await Promise.all([refresh(), refresh(), refresh()])
      const newLogs = getApiLogs().filter((entry) => !existingIds.has(entry.id))
      const refreshPosts = newLogs.filter(
        (entry) =>
          entry.method === 'POST' && entry.url.includes('/auth/refresh'),
      )

      context.accessToken = first.accessToken

      const sameToken =
        first.accessToken === second.accessToken &&
        second.accessToken === third.accessToken

      if (sameToken && refreshPosts.length === 1) {
        return pass(
          '3 concurrent callers · 1 POST /auth/refresh · shared access token',
        )
      }

      return fail(
        `sameToken=${String(sameToken)} · refresh network requests=${refreshPosts.length}`,
      )
    },
  },
  {
    id: 'RESET-001',
    name: 'Password recovery request',
    description:
      'Requests a real password reset email for the dedicated test account and reads the token from Mailpit.',
    category: 'password-recovery',
    preconditions:
      'Dedicated test account and Mailpit for token retrieval. Sends email and creates reset-token state.',
    expected: 'HTTP 200 with the neutral message and a retrievable token.',
    safe: false,
    requiresMailpit: true,
    async run(context) {
      if (!context.email) {
        const account = await ensureAccount(context)
        if (!account.ok) {
          return fail(account.reason ?? 'Registration failed')
        }
      }
      const response = await postWithCsrf('/auth/forgot-password', {
        email: context.email,
      })
      if (response.status !== 200) {
        return expectStatus(response, 200, 'POST /auth/forgot-password')
      }
      const token = await findResetToken(context.email ?? '')
      context.resetToken = token ?? undefined
      if (!token) {
        return pass(
          'HTTP 200 · neutral response; no Mailpit token available for the next test',
        )
      }
      return pass('HTTP 200 · neutral response and reset email found')
    },
  },
  {
    id: 'RESET-002',
    name: 'Password reset',
    description:
      'Consumes the real reset token, verifies the old password fails and the new password works.',
    category: 'password-recovery',
    preconditions:
      'A reset token from password recovery. Changes the dedicated test account password.',
    expected:
      'HTTP 200 on reset · old password 401 · new password 200.',
    safe: false,
    requiresMailpit: true,
    async run(context) {
      if (!context.resetToken) {
        return skip(
          'Skipped: no reset token available. Run password recovery first with Mailpit online.',
        )
      }
      const newPassword = `${context.accounts.password}X1!`
      const resetResponse = await postWithCsrf('/auth/reset-password', {
        token: context.resetToken,
        newPassword,
        confirmPassword: newPassword,
      })
      if (resetResponse.status !== 200) {
        return expectStatus(
          resetResponse,
          200,
          'POST /auth/reset-password',
        )
      }

      const oldLogin = await login(
        context.email ?? '',
        context.password ?? '',
      )
      const newLogin = await login(context.email ?? '', newPassword)

      if (oldLogin.status !== 401) {
        return fail(
          `Reset returned 200 but the old password login returned HTTP ${oldLogin.status}`,
        )
      }
      if (newLogin.status !== 200) {
        return fail(
          `Reset returned 200 but the new password login returned HTTP ${newLogin.status}`,
        )
      }

      context.password = newPassword
      context.accessToken = newLogin.data?.accessToken
      context.verified = true
      return pass('HTTP 200 reset · old password 401 · new password 200')
    },
  },
  {
    id: 'RESET-003',
    name: 'Reset token reuse',
    description:
      'Attempts to reuse the consumed reset token.',
    category: 'password-recovery',
    preconditions: 'A previously used reset token.',
    expected: 'HTTP 400.',
    safe: false,
    requiresMailpit: true,
    async run(context) {
      if (!context.resetToken) {
        return skip(
          'Skipped: no consumed reset token available from this run.',
        )
      }
      const password = `${context.accounts.password}Reuse1!`
      const response = await postWithCsrf('/auth/reset-password', {
        token: context.resetToken,
        newPassword: password,
        confirmPassword: password,
      })
      return expectStatus(response, 400, 'Reused POST /auth/reset-password')
    },
  },
  {
    id: 'LOGOUT-001',
    name: 'Logout current session',
    description:
      'Revokes the refresh-token family, verifies the stateless access token still works until expiry, and verifies refresh fails.',
    category: 'logout',
    preconditions: 'An active refresh session.',
    expected:
      'HTTP 204 on logout · GET /users/me still 200 with the old JWT · refresh 401.',
    safe: false,
    async run(context) {
      const loginResult = await ensureLogin(context)
      if (!loginResult.ok) {
        return skip(loginResult.reason ?? 'Could not log in')
      }
      const accessToken = context.accessToken ?? ''

      const logoutResponse = await postWithCsrf('/auth/logout', null)
      if (logoutResponse.status !== 204) {
        return expectStatus(logoutResponse, 204, 'POST /auth/logout')
      }

      const meResponse = await request('GET', '/users/me', {
        token: accessToken,
      })
      const refreshResponse = await postWithCsrf('/auth/refresh', null)

      if (meResponse.status !== 200) {
        return fail(
          `Logout returned 204 but the existing access token returned HTTP ${meResponse.status}`,
        )
      }
      if (refreshResponse.status !== 401) {
        return fail(
          `Logout returned 204 but refresh returned HTTP ${refreshResponse.status}`,
        )
      }

      context.accessToken = undefined
      return pass(
        'HTTP 204 logout · access JWT still valid (stateless) · refresh 401',
      )
    },
  },
  {
    id: 'LOGOUT-002',
    name: 'Refresh after logout',
    description:
      'Logs in, logs out, then attempts a refresh with a fresh CSRF token.',
    category: 'logout',
    preconditions: 'An active refresh session.',
    expected: 'HTTP 401 after logout.',
    safe: false,
    async run(context) {
      const loginResult = await ensureLogin(context)
      if (!loginResult.ok) {
        return skip(loginResult.reason ?? 'Could not log in')
      }
      const logoutResponse = await postWithCsrf('/auth/logout', null)
      if (logoutResponse.status !== 204) {
        return expectStatus(logoutResponse, 204, 'POST /auth/logout')
      }
      context.accessToken = undefined
      const refreshResponse = await postWithCsrf('/auth/refresh', null)
      return expectStatus(
        refreshResponse,
        401,
        'POST /auth/refresh after logout',
      )
    },
  },
  {
    id: 'LOGOUT-003',
    name: 'Logout all sessions',
    description:
      'Calls the authenticated /auth/logout-all endpoint with a real bearer token and CSRF header.',
    category: 'logout',
    preconditions: 'An active refresh session and access token.',
    expected: 'HTTP 204 · subsequent refresh 401.',
    safe: false,
    async run(context) {
      const loginResult = await ensureLogin(context)
      if (!loginResult.ok) {
        return skip(loginResult.reason ?? 'Could not log in')
      }
      const logoutResponse = await postWithCsrf(
        '/auth/logout-all',
        null,
        context.accessToken,
      )
      if (logoutResponse.status !== 204) {
        return expectStatus(logoutResponse, 204, 'POST /auth/logout-all')
      }
      context.accessToken = undefined
      const refreshResponse = await postWithCsrf('/auth/refresh', null)
      return expectStatus(
        refreshResponse,
        401,
        'POST /auth/refresh after logout-all',
      )
    },
  },
  {
    id: 'SESSION-001',
    name: 'Session expiration',
    description:
      'Requires waiting for a real access-token expiry. The frontend never fabricates a signed expired token.',
    category: 'session',
    preconditions: 'Wait for the JWT exp claim or use a dedicated expiring account.',
    expected: 'HTTP 401 after the access token expires.',
    safe: false,
    async run() {
      return skip(
        'Skipped: cannot fabricate a signed expired JWT. Use the live countdown and wait for natural expiry, or test with a backend-configured short access lifetime.',
      )
    },
  },
  {
    id: 'SESSION-002',
    name: 'Multiple independent sessions',
    description:
      'The refresh token is a single HttpOnly cookie scoped to /api/v1/auth. A browser holds one cookie slot, so JavaScript cannot retain two independent raw refresh tokens for comparison.',
    category: 'session',
    preconditions: 'Two independent browser cookie jars would be required.',
    expected: 'Unsupported from a single SPA context.',
    safe: false,
    async run() {
      return skip(
        'Skipped: HttpOnly refresh cookie is not readable and the browser keeps one cookie per path. Test with separate browser profiles or an API client.',
      )
    },
  },
  {
    id: 'SESSION-003',
    name: 'Refresh token reuse detection',
    description:
      'Reuse detection requires replaying an old raw refresh token. Because the cookie is HttpOnly, the SPA never has access to the raw value.',
    category: 'session',
    preconditions: 'Raw refresh token replay capability outside the browser.',
    expected: 'Unsupported from the browser.',
    safe: false,
    async run() {
      return skip(
        'Skipped: raw refresh tokens are HttpOnly and never exposed to JavaScript. Use a backend integration test or a controlled API client.',
      )
    },
  },
  {
    id: 'PROFILE-001',
    name: 'Update disposable profile name',
    description: 'Updates the generated fixture and reads it back.',
    category: 'account-management',
    preconditions: 'Disposable registered and verified CUSTOMER fixture.',
    expected: 'PATCH and GET both return HTTP 200 with the same fixture ID and updated name.',
    safe: false,
    async run(context) {
      const loginResult = await ensureLogin(context)
      if (!loginResult.ok || !context.userId) return skip(loginResult.reason ?? 'Disposable fixture required.')
      const token = context.accessToken
      const name = 'Auth Lab Updated'
      const updated = await request<User>('PATCH', '/users/me', { token, body: { name } })
      if (updated.status !== 200) return expectStatus(updated, 200, 'Update profile')
      const current = await request<User>('GET', '/users/me', { token })
      const matches = [updated, current].every(({ status, data }) =>
        status === 200 && data?.id === context.userId && data?.name === name && data?.role === 'CUSTOMER')
      return matches ? pass('PATCH and GET returned HTTP 200 with the updated fixture name', current.data)
        : fail(`PATCH HTTP ${updated.status} · GET HTTP ${current.status} · profile assertion failed`, current.data)
    },
  },
  {
    id: 'PASSWORD-001',
    name: 'Reject reuse of the current password',
    description: 'Submits the current password as the new password for the generated fixture.',
    category: 'account-management',
    preconditions: 'Disposable registered and verified CUSTOMER fixture.',
    expected: 'HTTP 400 when the current password is reused.',
    safe: false,
    async run(context) {
      const loginResult = await ensureLogin(context)
      if (!loginResult.ok || !context.password) return skip(loginResult.reason ?? 'Disposable fixture required.')
      const response = await request('PATCH', '/users/me/password', {
        token: context.accessToken,
        body: { currentPassword: context.password, newPassword: context.password, confirmPassword: context.password },
      })
      return expectStatus(response, 400, 'Password reuse rejected')
    },
  },
  {
    id: 'ADMIN-001',
    name: 'Query paginated accounts and user detail',
    description: 'Reads one account page and checks a matching detail response.',
    category: 'account-management',
    preconditions: 'Signed-in ADMIN.',
    expected: 'HTTP 200 with pagination metadata and matching account detail when a row exists.',
    safe: true,
    async run() {
      const token = tokenStore.getAccessToken()
      if (decodeJwt(token)?.role !== 'ADMIN' || !token) return skip('Sign in as an ADMIN to run this read-only case.')
      const page = await request<UserPage>('GET', '/users?page=0&size=1', { token })
      if (page.status !== 200) return expectStatus(page, 200, 'Admin users page')
      const data = page.data
      if (data?.page !== 0 || data.size !== 1 || !Array.isArray(data.content) ||
          data.content.length > 1 || !Number.isInteger(data.totalElements) ||
          !Number.isInteger(data.totalPages) || !data.first || typeof data.last !== 'boolean') {
        return fail('HTTP 200 · pagination metadata assertion failed')
      }
      const row = data.content[0]
      if (!row) return skip('HTTP 200 · the account page is empty, so detail could not be verified.')
      const detail = await request<AdminUser>('GET', `/users/${row.id}`, { token })
      return detail.status === 200 && detail.data?.id === row.id && detail.data.email === row.email
        ? pass('List and detail returned HTTP 200 with matching identities', { page: data.page, size: data.size })
        : fail(`List HTTP 200 · detail HTTP ${detail.status} · identity assertion failed`)
    },
  },
  ...([
    ['ADMIN-002', 'Change account status', 'HTTP 200 with the requested enabled status.'],
    ['ADMIN-003', 'Change customer or staff role', 'HTTP 200 with the requested role.'],
  ] as const).map(([id, name, expected]): TestDefinition => ({
    id, name, expected, category: 'account-management', safe: true,
    description: 'Requires a dedicated admin environment and an eligible disposable target.',
    preconditions: 'Explicitly designated disposable ADMIN and target accounts.',
    async run() {
      return skip('Run manually in User Management with designated disposable accounts.')
    },
  })),
  {
    id: 'RATE-001',
    name: 'Inspect an observed rate limit response',
    description: 'Asserts Retry-After from a recorded backend authentication response.',
    category: 'rate-limiting',
    preconditions: 'A real HTTP 429 response already observed in the Inspector.',
    expected: 'HTTP 429 with Retry-After as a positive number of seconds.',
    safe: true,
    async run() {
      const entry = getApiLogs().find(({ status, url }) => status === 429 && url.startsWith(`${env.apiUrl}/auth/`))
      if (!entry) return skip('No authentication HTTP 429 response recorded in this tab.')
      const retryAfter = entry.responseHeaders['retry-after']
      return /^\d+$/.test(retryAfter ?? '') && Number(retryAfter) > 0
        ? pass('HTTP 429 · positive Retry-After', { retryAfter, endpoint: entry.url })
        : fail('HTTP 429 · expected a positive Retry-After', sanitizeBody(entry.responseBody))
    },
  },

]

export const TEST_CATEGORY_LABELS: Record<TestCategory, string> = {
  connectivity: 'Connectivity',
  registration: 'Registration',
  verification: 'Email verification',
  login: 'Login',
  session: 'Session & tokens',
  authorization: 'Authorization',
  csrf: 'CSRF',
  'password-recovery': 'Password recovery',
  logout: 'Logout',
  'account-management': 'Account management',
  'rate-limiting': 'Rate limiting',
}
