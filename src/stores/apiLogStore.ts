import type { ApiLogEntry } from '../types/api.types'

const MAX_LOG_ENTRIES = 300

type LogListener = () => void

let logs: ApiLogEntry[] = []
const listeners = new Set<LogListener>()

const notify = (): void => {
  listeners.forEach((listener) => listener())
}

const createId = (): string => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `log-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const addApiLog = (
  entry: Omit<ApiLogEntry, 'id'>,
): ApiLogEntry => {
  const next: ApiLogEntry = { ...entry, id: createId() }
  logs = [next, ...logs].slice(0, MAX_LOG_ENTRIES)
  notify()
  return next
}

export const clearApiLogs = (): void => {
  logs = []
  notify()
}

export const getApiLogs = (): ApiLogEntry[] => logs

export const subscribeApiLogs = (listener: LogListener): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const apiLogStats = (): {
  total: number
  successful: number
  failed: number
} => {
  let successful = 0
  let failed = 0

  logs.forEach((entry) => {
    if (entry.status !== null && entry.status >= 200 && entry.status < 400) {
      successful += 1
    } else {
      failed += 1
    }
  })

  return { total: logs.length, successful, failed }
}
