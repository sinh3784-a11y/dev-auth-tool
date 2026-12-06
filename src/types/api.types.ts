export interface ApiProblemDetails {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  message?: string
  errors?: Record<string, string>
  [key: string]: unknown
}

export interface ApiErrorResult {
  status: number | null
  message: string
  title?: string
  fieldErrors: Record<string, string>
  raw?: unknown
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface ApiLogEntry {
  id: string
  method: string
  url: string
  timestamp: string
  durationMs: number
  status: number | null
  requestHeaders: Record<string, string>
  requestBody: unknown
  responseHeaders: Record<string, string>
  responseBody: unknown
  error?: string
  ok: boolean
}

export type TestStatus = 'not-run' | 'running' | 'passed' | 'failed' | 'skipped'

export interface TestResultSummary {
  id: string
  status: TestStatus
  durationMs: number
  executedAt: string
}
