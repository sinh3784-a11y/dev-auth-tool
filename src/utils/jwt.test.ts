import { describe, expect, it } from 'vitest'
import {
  decodeJwt,
  expiresAtFromToken,
  isTokenExpired,
  tokenFingerprint,
} from './jwt'

const base64Url = (value: string): string =>
  btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const makeToken = (payload: Record<string, unknown>): string =>
  `${base64Url(JSON.stringify({ alg: 'none', typ: 'JWT' }))}.${base64Url(
    JSON.stringify(payload),
  )}.signature`

const nowSeconds = (): number => Math.floor(Date.now() / 1000)

describe('decodeJwt', () => {
  it('decodes a base64url payload', () => {
    const token = makeToken({
      sub: 'user@example.test',
      role: 'CUSTOMER',
      jti: 'abcdef123456',
    })
    const decoded = decodeJwt(token)
    expect(decoded?.sub).toBe('user@example.test')
    expect(decoded?.role).toBe('CUSTOMER')
    expect(decoded?.jti).toBe('abcdef123456')
  })

  it('returns null for malformed tokens', () => {
    expect(decodeJwt(null)).toBeNull()
    expect(decodeJwt('not-a-jwt')).toBeNull()
    expect(decodeJwt('a.b')).toBeNull()
  })
})

describe('expiresAtFromToken', () => {
  it('prefers the exp claim', () => {
    const exp = nowSeconds() + 900
    const token = makeToken({ exp })
    expect(expiresAtFromToken(token, 1)).toBe(exp * 1000)
  })

  it('falls back to expiresIn when exp is missing', () => {
    const before = Date.now()
    const result = expiresAtFromToken(makeToken({}), 60)
    expect(result).not.toBeNull()
    expect(result! - before).toBeGreaterThanOrEqual(59_000)
    expect(result! - before).toBeLessThanOrEqual(61_000)
  })

  it('returns null without exp or fallback', () => {
    expect(expiresAtFromToken(makeToken({}))).toBeNull()
  })
})

describe('tokenFingerprint', () => {
  it('returns a truncated jti', () => {
    const token = makeToken({ jti: 'abcdef1234567890' })
    expect(tokenFingerprint(token)).toBe('abcdef12…')
  })

  it('handles missing tokens and jti', () => {
    expect(tokenFingerprint(null)).toBe('no token')
    expect(tokenFingerprint(makeToken({}))).toBe('token present')
  })
})

describe('isTokenExpired', () => {
  it('detects expired and valid tokens', () => {
    expect(isTokenExpired(makeToken({ exp: nowSeconds() - 10 }))).toBe(true)
    expect(isTokenExpired(makeToken({ exp: nowSeconds() + 300 }))).toBe(false)
    expect(isTokenExpired(null)).toBe(true)
  })
})
