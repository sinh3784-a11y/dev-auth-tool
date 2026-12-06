import { describe, expect, it } from 'vitest'
import { getPasswordStrength } from './password'

describe('getPasswordStrength', () => {
  it('rates very short passwords as very weak', () => {
    const result = getPasswordStrength('short')
    expect(result.score).toBe(0)
    expect(result.label).toBe('Very weak')
    expect(result.suggestions.length).toBeGreaterThan(0)
  })

  it('rates mixed-case passwords with numbers and symbols highly', () => {
    const result = getPasswordStrength('AuthLab!234')
    expect(result.score).toBe(3)
    expect(result.label).toBe('Strong')
  })

  it('caps the score at four', () => {
    const result = getPasswordStrength('VeryStrongPassword!2345')
    expect(result.score).toBe(4)
    expect(result.label).toBe('Very strong')
  })
})
