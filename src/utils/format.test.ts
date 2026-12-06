import { describe, expect, it } from 'vitest'
import {
  formatCountdown,
  formatDateTime,
  formatDuration,
} from './format'

describe('formatDuration', () => {
  it('formats milliseconds and seconds', () => {
    expect(formatDuration(500)).toBe('500 ms')
    expect(formatDuration(1500)).toBe('1.50 s')
  })
})

describe('formatCountdown', () => {
  it('formats minutes and seconds', () => {
    expect(formatCountdown(65)).toBe('01m 05s')
    expect(formatCountdown(0)).toBe('00m 00s')
  })

  it('includes hours when needed', () => {
    expect(formatCountdown(3661)).toBe('1h 01m 01s')
  })
})

describe('formatDateTime', () => {
  it('returns a dash for empty or invalid values', () => {
    expect(formatDateTime(null)).toBe('—')
    expect(formatDateTime('not-a-date')).toBe('—')
  })

  it('formats a valid date', () => {
    expect(formatDateTime('2024-01-02T03:04:05.000Z')).not.toBe('—')
  })
})
