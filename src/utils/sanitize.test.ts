import { describe, expect, it } from 'vitest'
import {
  sanitizeBody,
  sanitizeHeaders,
  sanitizeText,
  sanitizeUrl,
} from './sanitize'

const JWT =
  'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIn0.abcdefghijklmnopqrstuvwxyz'

describe('sanitizeUrl', () => {
  it('redacts sensitive query parameters', () => {
    const result = sanitizeUrl('/api/v1/auth/verify-email?token=abc123&x=1')
    expect(result).toContain('token=%5BREDACTED%5D')
    expect(result).toContain('x=1')
  })

  it('redacts JWT-looking query values', () => {
    const result = sanitizeUrl(`/callback?value=${JWT}`)
    expect(result).toContain('value=%5BREDACTED%5D')
  })

  it('leaves URLs without a query unchanged', () => {
    expect(sanitizeUrl('/api/v1/health')).toBe('/api/v1/health')
  })
})

describe('sanitizeHeaders', () => {
  it('omits authorization and cookie headers entirely', () => {
    const result = sanitizeHeaders({
      Authorization: 'Bearer secret',
      Cookie: 'refresh_token=abc',
      'Set-Cookie': 'refresh_token=abc',
      'Content-Type': 'application/json',
    })

    expect(result).toEqual({ 'Content-Type': 'application/json' })
  })

  it('redacts other sensitive header keys', () => {
    const result = sanitizeHeaders({ 'X-Csrf-Token': 'abc', 'X-XSRF-TOKEN': 'def' })
    expect(result).toEqual({ 'X-Csrf-Token': '[REDACTED]', 'X-XSRF-TOKEN': '[REDACTED]' })
  })
})

describe('sanitizeBody', () => {
  it('redacts Axios-serialized request bodies before logging', () => {
    expect(sanitizeBody('{"currentPassword":"secret-value","api_key":"another-secret","name":"User"}'))
      .toEqual({ currentPassword: '[REDACTED]', api_key: '[REDACTED]', name: 'User' })
  })

  it('redacts password and token fields recursively', () => {
    const result = sanitizeBody({
      email: 'user@example.test',
      password: 'Secret!2345',
      nested: { accessToken: JWT },
      values: [JWT],
    }) as Record<string, unknown>

    expect(result.email).toBe('user@example.test')
    expect(result.password).toBe('[REDACTED]')
    expect((result.nested as Record<string, unknown>).accessToken).toBe(
      '[REDACTED]',
    )
    expect(result.values).toEqual(['[REDACTED]'])
  })
})

describe('sanitizeText', () => {
  it('redacts bearer tokens and sensitive query values', () => {
    const result = sanitizeText(
      'Authorization: Bearer abc.def.ghi and /reset?token=secret',
    )
    expect(result).not.toContain('abc.def.ghi')
    expect(result).not.toContain('secret')
  })
})
