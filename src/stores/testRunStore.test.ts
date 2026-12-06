import { beforeEach, describe, expect, it } from 'vitest'
import {
  getTestResults,
  resetTestResults,
  setTestResult,
  subscribeTestResults,
} from './testRunStore'

describe('testRunStore', () => {
  beforeEach(() => {
    localStorage.clear()
    resetTestResults()
  })

  it('stores status and duration per test id', () => {
    setTestResult('CONN-001', 'passed', 42)
    const results = getTestResults()
    expect(results['CONN-001']?.status).toBe('passed')
    expect(results['CONN-001']?.durationMs).toBe(42)
    expect(results['CONN-001']?.executedAt).toBeTruthy()
  })

  it('persists to localStorage and reloads the persisted shape', () => {
    setTestResult('LOGIN-001', 'failed', 10)
    const raw = localStorage.getItem('cinema-auth-lab.test-results')
    expect(raw).toContain('LOGIN-001')
    expect(raw).not.toContain('accessToken')
  })

  it('resets results and notifies subscribers', () => {
    let notifications = 0
    const unsubscribe = subscribeTestResults(() => {
      notifications += 1
    })

    setTestResult('CSRF-001', 'passed', 5)
    expect(notifications).toBe(1)

    resetTestResults()
    expect(getTestResults()).toEqual({})
    expect(notifications).toBe(2)

    unsubscribe()
  })
})
