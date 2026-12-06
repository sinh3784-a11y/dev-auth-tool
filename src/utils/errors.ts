import axios from 'axios'
import { env } from '../config/env'
import { retryAfterDeadline } from '../services/rateCooldown'
import type { ApiErrorResult, ApiProblemDetails } from '../types/api.types'
import { sanitizeText } from './sanitize'

const readFieldErrors = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== 'object') {
    return {}
  }

  const result: Record<string, string> = {}
  Object.entries(value as Record<string, unknown>).forEach(([key, message]) => {
    if (typeof message === 'string') {
      result[key] = sanitizeText(message)
    }
  })
  return result
}

export const parseApiError = (error: unknown): ApiErrorResult => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null
    const data = error.response?.data

    if (axios.isCancel(error)) {
      return { status: null, message: 'The request was canceled.', fieldErrors: {} }
    }

    if (error.code === 'ERR_INVALID_API_RESPONSE') {
      return { status, message: error.message, fieldErrors: {} }
    }

    if (!error.response) {
      return {
        status,
        message:
          error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
            ? env.appEnv === 'staging'
              ? 'The staging API timed out. Render may still be starting the backend. Try again shortly.'
              : 'The backend request timed out.'
            : 'Cannot reach the backend. Check connectivity, the proxy, and browser CORS errors.',
        fieldErrors: {},
        raw: error.message,
      }
    }

    if (status === 429) {
      const retryAfter = error.response.headers?.['retry-after']
      const now = Date.now()
      const deadline = retryAfterDeadline(typeof retryAfter === 'string' ? retryAfter : undefined, now)
      const guidance = deadline !== null
        ? ` Try again in ${Math.max(0, Math.ceil((deadline - now) / 1000))} seconds.`
        : ' Try again later.'
      return { status, message: `Too many requests.${guidance}`, fieldErrors: {} }
    }

    if (status === 502 || status === 503 || status === 504) {
      const service = error.config?.url?.startsWith('/auth/') ? 'Authentication service' : 'Backend'
      return { status, message: `${service} temporarily unavailable. Try again shortly.`, fieldErrors: {} }
    }

    if (typeof data === 'string' && data.trim() && !data.trimStart().startsWith('<')) {
      return {
        status,
        message: sanitizeText(data),
        fieldErrors: {},
        raw: data,
      }
    }

    if (data && typeof data === 'object') {
      const problem = data as ApiProblemDetails
      const fieldErrors = readFieldErrors(problem.errors)
      const message =
        (typeof problem.detail === 'string' && problem.detail) ||
        (typeof problem.message === 'string' && problem.message) ||
        (typeof problem.title === 'string' && problem.title) ||
        `Request failed with HTTP ${status ?? 'unknown'}`

      return {
        status,
        message: sanitizeText(message),
        title: typeof problem.title === 'string' ? problem.title : undefined,
        fieldErrors,
        raw: data,
      }
    }

    return {
      status,
      message: ({
        400: 'The request was invalid.',
        401: 'Authentication is required or the credentials are invalid.',
        403: 'Access denied or restricted.',
        404: 'The resource or endpoint is unavailable.',
        409: 'The request conflicts with the current resource state.',
        500: 'The backend encountered an internal error.',
      }[status ?? 0] ?? `Request failed with HTTP ${status ?? 'unknown'}`),
      fieldErrors: {},
      raw: data,
    }
  }

  if (error instanceof Error) {
    return {
      status: null,
      message: sanitizeText(error.message),
      fieldErrors: {},
      raw: error.message,
    }
  }

  return {
    status: null,
    message: 'An unexpected error occurred.',
    fieldErrors: {},
    raw: error,
  }
}
