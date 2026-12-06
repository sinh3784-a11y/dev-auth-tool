import { describe, expect, it } from 'vitest'
import { retryAfterDeadline } from './rateCooldown'

describe('Retry-After', () => {
  const now = Date.UTC(2026, 0, 1)
  it('accepts both delay seconds and HTTP dates', () => {
    expect(retryAfterDeadline('7', now)).toBe(now + 7000)
    expect(retryAfterDeadline(new Date(now + 7000).toUTCString(), now)).toBe(now + 7000)
  })
  it('does not invent a deadline for missing or malformed values', () => {
    expect(retryAfterDeadline(undefined, now)).toBeNull()
    expect(retryAfterDeadline('invalid', now)).toBeNull()
  })
})
