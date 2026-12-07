import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'
import { singleFlight, withAuthSessionLock } from '../services/authSessionLock'
import { enforceCooldown, observeRateLimit } from '../services/rateCooldown'
import { env } from '../config/env'
import { addApiLog } from '../stores/apiLogStore'
import { assertAuthResponse, assertCsrfResponse, type AuthResponse, type CsrfResponse } from '../types/auth.types'
import { csrfManager } from '../services/csrfManager'
import { sanitizeBody, sanitizeHeaders, sanitizeText, sanitizeUrl } from '../utils/sanitize'
import { decodeJwt } from '../utils/jwt'
import { tokenStore } from '../utils/tokenStore'

declare module 'axios' {
  export interface AxiosRequestConfig {
    skipAuth?: boolean
    skipCsrf?: boolean
    skipRefresh?: boolean
    _retry?: boolean
    _startedAt?: number
  }
}

const CSRF_EXEMPT_PATHS = ['/auth/login', '/auth/register', '/auth/csrf']

const plainMethods = new Set(['get', 'head', 'options'])

const isPlainMethod = (method: string | undefined): boolean =>
  plainMethods.has((method ?? 'get').toLowerCase())

const urlPath = (config: InternalAxiosRequestConfig): string => {
  const url = config.url ?? ''
  if (/^https?:\/\//i.test(url)) {
    try {
      const parsed = new URL(url)
      return parsed.pathname + parsed.search
    } catch {
      return url
    }
  }
  return url
}

const headersToRecord = (headers: unknown): Record<string, unknown> => {
  if (!headers) {
    return {}
  }

  if (headers instanceof AxiosHeaders) {
    return headers.toJSON()
  }

  if (typeof headers === 'object') {
    return headers as Record<string, unknown>
  }

  return {}
}

const instanceUrl = (config: InternalAxiosRequestConfig): string =>
  axios.getUri(config)

const recordLog = (
  config: InternalAxiosRequestConfig,
  response?: AxiosResponse,
  error?: unknown,
): void => {
  const now = performance.now()
  const startedAt = config._startedAt ?? now
  const status = response?.status ?? null
  const hasEmailSecret = ['/auth/verify-email', '/auth/reset-password'].includes(urlPath(config))
  if (status === 429) {
    const retryAfter = response?.headers['retry-after']
    observeRateLimit(urlPath(config), typeof retryAfter === 'string' ? retryAfter : undefined)
  }
  const errorMessage =
    !hasEmailSecret && error && typeof error === 'object' && 'message' in error
      ? sanitizeText(String((error as { message?: unknown }).message ?? ''))
      : undefined

  addApiLog({
    method: (config.method ?? 'get').toUpperCase(),
    url: sanitizeUrl(instanceUrl(config)),
    timestamp: new Date().toISOString(),
    durationMs: Math.max(0, Math.round(now - startedAt)),
    status,
    requestHeaders: sanitizeHeaders(headersToRecord(config.headers)),
    requestBody: hasEmailSecret ? '[REDACTED]' : sanitizeBody(config.data),
    responseHeaders: sanitizeHeaders(headersToRecord(response?.headers)),
    responseBody: hasEmailSecret ? undefined : sanitizeBody(response?.data),
    error:
      errorMessage ||
      (status !== null && status >= 400 ? `HTTP ${status}` : undefined),
    ok: !error && status !== null && status >= 200 && status < 400,
  })
}

const attachLogging = (instance: AxiosInstance): void => {
  instance.interceptors.request.use((config) => {
    enforceCooldown(urlPath(config))
    config._startedAt = performance.now()
    return config
  })

  instance.interceptors.response.use(
    (response) => {
      const body: unknown = response.data
      if (response.status >= 200 && response.status < 300 && response.status !== 204 && (body === null || typeof body !== 'object')) {
        const error = new AxiosError('The backend returned an invalid JSON response.', 'ERR_INVALID_API_RESPONSE',
          response.config, response.request, response)
        recordLog(response.config, response, error)
        throw error
      }
      recordLog(response.config, response)
      return response
    },
    (error: unknown) => {
      if (axios.isAxiosError(error) && error.config?._startedAt !== undefined && !axios.isCancel(error)) {
        recordLog(error.config, error.response, error)
      }
      return Promise.reject(error)
    },
  )
}

const clientOptions = {
  baseURL: env.apiUrl,
  withCredentials: true,
  withXSRFToken: false,
  timeout: env.apiTimeoutMs,
  headers: { Accept: 'application/json' },
}

export const apiClient = axios.create(clientOptions)
export const rawClient = axios.create(clientOptions)

attachLogging(rawClient)
attachLogging(apiClient)

apiClient.interceptors.request.use((config) => {
  const path = urlPath(config)

  if (!config.skipAuth) {
    const accessToken = tokenStore.getAccessToken()
    if (accessToken) {
      config.headers.set('Authorization', `Bearer ${accessToken}`)
    }
  }

  const method = (config.method ?? 'get').toLowerCase()
  const isAuthRoute = path.startsWith('/auth/')
  const isExempt = CSRF_EXEMPT_PATHS.some((exempt) => path.startsWith(exempt))
  const csrf = csrfManager.get()

  if (
    !config.skipCsrf &&
    !isPlainMethod(method) &&
    isAuthRoute &&
    !isExempt &&
    csrf
  ) {
    config.headers.set(csrf.headerName, csrf.token)
  }

  return config
})



const performRefresh = async (): Promise<AuthResponse> => {
  enforceCooldown('/auth/refresh')
  const previousToken = tokenStore.getAccessToken()
  const previousSubject = decodeJwt(previousToken)?.sub
  const csrfResponse = await rawClient.get<CsrfResponse>('/auth/csrf')
  assertCsrfResponse(csrfResponse.data)
  csrfManager.set(csrfResponse.data.headerName, csrfResponse.data.token)

  const response = await rawClient.post<AuthResponse>(
    '/auth/refresh',
    null,
    {
      headers: {
        [csrfResponse.data.headerName]: csrfResponse.data.token,
      },
    },
  )

  assertAuthResponse(response.data)
  if (previousToken !== tokenStore.getAccessToken() ||
      (previousSubject && previousSubject !== String(response.data.user.id))) {
    tokenStore.clear('The browser session changed. Sign in again to continue.')
    throw new Error('The browser session changed. Sign in again to continue.')
  }

  tokenStore.setSession(response.data.accessToken, response.data.expiresIn, response.data.user)
  return response.data
}

export const refreshAccessToken = singleFlight(() => withAuthSessionLock(async () => {
  try {
    return await performRefresh()
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      tokenStore.clear(tokenStore.hasRefreshSession() ? 'Your session expired. Please sign in again.' : undefined)
    }
    throw error
  }
}))

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) {
      return Promise.reject(error)
    }

    const config = error.config
    const status = error.response?.status

    if (!config || status !== 401 || config.skipAuth || config.skipRefresh) {
      return Promise.reject(error)
    }

    const sentToken = config.headers.get('Authorization')
    const currentToken = tokenStore.getAccessToken()
    if (config._retry || !isPlainMethod(config.method)) {
      if (currentToken && sentToken === `Bearer ${currentToken}` &&
          (config._retry || (tokenStore.getExpiresAt() ?? 0) > Date.now())) {
        tokenStore.clear('Your session expired. Please sign in again.')
      }
      return Promise.reject(error)
    }

    const path = urlPath(config)
    if (path.startsWith('/auth/refresh') || path.startsWith('/auth/login')) {
      return Promise.reject(error)
    }

    if (!tokenStore.hasRefreshSession() || config.signal?.aborted) {
      return Promise.reject(error)
    }

    config._retry = true
    if (currentToken && sentToken !== `Bearer ${currentToken}`) {
      const previousSubject = typeof sentToken === 'string' ? decodeJwt(sentToken.slice(7))?.sub : undefined
      if (previousSubject && previousSubject === decodeJwt(currentToken)?.sub) {
        return apiClient.request(config)
      }
      return Promise.reject(error)
    }

    await refreshAccessToken()
    return apiClient.request(config)
  },
)
