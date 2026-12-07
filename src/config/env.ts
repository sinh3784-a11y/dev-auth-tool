const trimTrailingSlash = (value: string): string => value.replace(/\/+$/, '')

const staging = import.meta.env.MODE === 'staging'
const rawApiUrl = staging ? '/api/v1'
  : import.meta.env.VITE_API_BASE_URL?.trim() || import.meta.env.VITE_API_URL?.trim() || '/api/v1'
const rawMailpitUrl = import.meta.env.VITE_MAILPIT_URL?.trim() || '/mailpit'

const configuredEnv = import.meta.env.VITE_APP_ENV?.trim()
const appEnv = staging ? 'staging'
  : import.meta.env.DEV ? configuredEnv || 'development'
  : configuredEnv === 'staging' ? 'staging' : 'production'

const timeoutMs = Number(import.meta.env.VITE_API_TIMEOUT_MS)

export const env = {
  apiUrl: trimTrailingSlash(rawApiUrl),
  apiOrigin: import.meta.env.VITE_RESOLVED_PROXY_ORIGIN || '',
  apiTimeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : appEnv === 'staging' ? 60_000 : 20_000,
  appName: import.meta.env.VITE_APP_NAME?.trim() || 'Cinema Auth Lab',
  appEnv,
  isProduction: appEnv === 'production',
  mailpitUrl: import.meta.env.DEV && appEnv === 'development' ? trimTrailingSlash(rawMailpitUrl) : '',
  allowUnsafeTests: import.meta.env.DEV && appEnv === 'development' &&
    import.meta.env.VITE_ALLOW_UNSAFE_TESTS === 'true',
  recoveryAvailable: (import.meta.env.VITE_EMAIL_AUTH_ENABLED ??
    String(appEnv === 'development' || appEnv === 'staging')) === 'true',
} as const

export const isApiCrossOrigin = (): boolean => {
  if (typeof window === 'undefined' || !/^https?:\/\//i.test(env.apiUrl)) {
    return false
  }

  try {
    return new URL(env.apiUrl).origin !== window.location.origin
  } catch {
    return false
  }
}

export const unsafeTestsAllowed = (): boolean => {
  if (env.isProduction) {
    return false
  }

  if (!env.allowUnsafeTests) {
    return false
  }

  if (typeof window === 'undefined') {
    return true
  }

  return (
    ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
  )
}
