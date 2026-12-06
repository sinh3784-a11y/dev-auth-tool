const SENSITIVE_KEY = /(password|authorization|cookie|secret|token|xsrf|csrf|api[-_]?key|credential)/i
const OMIT_HEADER = /^(authorization|cookie|set-cookie)$/i
const JWT_PATTERN = /^[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}$/

const REDACTED = '[REDACTED]'

export const isSensitiveKey = (key: string): boolean => SENSITIVE_KEY.test(key)

export const sanitizeUrl = (url: string): string => {
  const queryStart = url.indexOf('?')
  const pathname = queryStart === -1 ? url : url.slice(0, queryStart)
  const query = queryStart === -1 ? '' : url.slice(queryStart + 1)
  if (!query || !pathname) {
    return url
  }

  const params = new URLSearchParams(query)
  params.forEach((value, key) => {
    if (isSensitiveKey(key)) {
      params.set(key, REDACTED)
    } else if (JWT_PATTERN.test(value)) {
      params.set(key, REDACTED)
    }
  })

  const sanitizedQuery = params.toString()
  return sanitizedQuery ? `${pathname}?${sanitizedQuery}` : pathname
}

export const sanitizeHeaders = (
  headers: Record<string, unknown>,
): Record<string, string> => {
  const sanitized: Record<string, string> = {}

  Object.entries(headers).forEach(([key, value]) => {
    if (OMIT_HEADER.test(key)) {
      return
    }

    if (isSensitiveKey(key)) {
      sanitized[key] = REDACTED
      return
    }

    if (/^(location|content-location|referer)$/i.test(key) && typeof value === 'string') {
      sanitized[key] = sanitizeUrl(value)
      return
    }

    if (Array.isArray(value)) {
      sanitized[key] = value.map((item) => sanitizeText(String(item))).join(', ')
      return
    }

    if (value !== undefined && value !== null) {
      sanitized[key] = sanitizeText(String(value))
    }
  })

  return sanitized
}

export const sanitizeValue = (value: unknown, depth = 0): unknown => {
  if (depth > 8) {
    return '[MAX_DEPTH]'
  }

  if (value === null || value === undefined || value === '') {
    return value
  }

  if (typeof value === 'string') {
    if (JWT_PATTERN.test(value)) {
      return REDACTED
    }
    return sanitizeText(value)
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1))
  }

  if (typeof value === 'object') {
    const sanitized: Record<string, unknown> = {}
    Object.entries(value as Record<string, unknown>).forEach(([key, item]) => {
      sanitized[key] = isSensitiveKey(key)
        ? REDACTED
        : sanitizeValue(item, depth + 1)
    })
    return sanitized
  }

  return String(value)
}

export const sanitizeBody = (body: unknown): unknown => {
  if (typeof body === 'string' && body.trim()) {
    try {
      return sanitizeValue(JSON.parse(body))
    } catch {
      return '[REDACTED UNSTRUCTURED BODY]'
    }
  }
  return sanitizeValue(body)
}

export const sanitizeText = (text: string): string => {
  if (JWT_PATTERN.test(text)) {
    return REDACTED
  }

  return text
    .replace(/\b[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, REDACTED)
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]')
    .replace(
      /([?&](?:token|access_token|refresh_token|csrf|secret|api[-_]?key|password)=)[^&\s]+/gi,
      `$1${REDACTED}`,
    )
}
