import { describe, expect, it } from 'vitest'
import {
  AUTH_TEST_CASES,
  TEST_CATEGORY_LABELS,
} from './authTestSuite'

describe('AUTH_TEST_CASES', () => {
  it('contains unique, well-formed test definitions', () => {
    const ids = AUTH_TEST_CASES.map((test) => test.id)
    expect(new Set(ids).size).toBe(ids.length)

    AUTH_TEST_CASES.forEach((test) => {
      expect(test.id).toMatch(/^[A-Z]+-\d{3}$/)
      expect(test.name.length).toBeGreaterThan(0)
      expect(test.description.length).toBeGreaterThan(0)
      expect(test.preconditions.length).toBeGreaterThan(0)
      expect(test.expected.length).toBeGreaterThan(0)
      expect(typeof test.safe).toBe('boolean')
      expect(typeof test.run).toBe('function')
      expect(TEST_CATEGORY_LABELS[test.category]).toBeTruthy()
    })
  })

  it('covers both safe and destructive cases', () => {
    expect(AUTH_TEST_CASES.some((test) => test.safe)).toBe(true)
    expect(AUTH_TEST_CASES.some((test) => !test.safe)).toBe(true)
  })

  it('covers every declared category', () => {
    const categories = new Set(AUTH_TEST_CASES.map((test) => test.category))
    categories.forEach((category) => {
      expect(TEST_CATEGORY_LABELS[category]).toBeTruthy()
    })
    expect(Object.keys(TEST_CATEGORY_LABELS)).toHaveLength(categories.size)
  })

  it('returns a skip outcome for checks that cannot be fabricated safely', async () => {
    const expired = AUTH_TEST_CASES.find((test) => test.id === 'SESSION-001')
    expect(expired).toBeTruthy()
    const outcome = await expired!.run({
      accounts: {
        accountName: 'Auth Lab',
        email: 'authlab@example.test',
        password: 'AuthLab!2345',
        adminEmail: '',
        adminPassword: '',
      },
    })
    expect(outcome.skipped).toBe(true)
    expect(outcome.passed).toBe(false)
  })
})
