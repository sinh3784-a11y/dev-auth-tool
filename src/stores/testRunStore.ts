import { env } from '../config/env'
import type { TestResultSummary, TestStatus } from '../types/api.types'

const STORAGE_KEY = env.appEnv === 'staging'
  ? `cinema-auth-lab.test-results.staging:${env.apiOrigin}`
  : 'cinema-auth-lab.test-results'

type TestRunListener = () => void

const listeners = new Set<TestRunListener>()

const load = (): Record<string, TestResultSummary> => {
  if (typeof localStorage === 'undefined') {
    return {}
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return {}
    }
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return {}
    }
    return parsed as Record<string, TestResultSummary>
  } catch {
    return {}
  }
}

let results: Record<string, TestResultSummary> = load()

const persist = (): void => {
  if (typeof localStorage === 'undefined') {
    return
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(results))
  } catch {
    // Storage may be unavailable; results remain in memory.
  }
}

const notify = (): void => {
  listeners.forEach((listener) => listener())
}

export const getTestResults = (): Record<string, TestResultSummary> => results

export const setTestResult = (
  id: string,
  status: TestStatus,
  durationMs = 0,
): void => {
  results = {
    ...results,
    [id]: {
      id,
      status,
      durationMs,
      executedAt: new Date().toISOString(),
    },
  }
  persist()
  notify()
}

export const resetTestResults = (): void => {
  results = {}
  persist()
  notify()
}

export const subscribeTestResults = (
  listener: TestRunListener,
): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
