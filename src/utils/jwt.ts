import type { DecodedAccessToken } from '../types/auth.types'

const decodeBase64Url = (value: string): string => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    '=',
  )

  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))

  return new TextDecoder().decode(bytes)
}

export const decodeJwt = (token: string | null): DecodedAccessToken | null => {
  if (!token) {
    return null
  }

  const parts = token.split('.')
  if (parts.length !== 3 || !parts[1]) {
    return null
  }

  try {
    const parsed: unknown = JSON.parse(decodeBase64Url(parts[1]))
    if (!parsed || typeof parsed !== 'object') {
      return null
    }
    return parsed as DecodedAccessToken
  } catch {
    return null
  }
}

export const expiresAtFromToken = (
  token: string,
  fallbackExpiresInSeconds?: number,
): number | null => {
  const decoded = decodeJwt(token)
  if (decoded?.exp && Number.isFinite(decoded.exp)) {
    return decoded.exp * 1000
  }

  if (
    typeof fallbackExpiresInSeconds === 'number' &&
    Number.isFinite(fallbackExpiresInSeconds)
  ) {
    return Date.now() + fallbackExpiresInSeconds * 1000
  }

  return null
}

export const tokenFingerprint = (token: string | null): string => {
  const decoded = decodeJwt(token)
  if (!decoded?.jti) {
    return token ? 'token present' : 'no token'
  }
  return `${decoded.jti.slice(0, 8)}…`
}

export const isTokenExpired = (token: string | null): boolean => {
  if (!token) {
    return true
  }
  const decoded = decodeJwt(token)
  if (!decoded?.exp) {
    return false
  }
  return decoded.exp * 1000 <= Date.now()
}
