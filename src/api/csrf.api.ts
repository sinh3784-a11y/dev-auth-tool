import { rawClient } from './axios'
import { csrfManager } from '../services/csrfManager'
import { assertCsrfResponse, type CsrfResponse } from '../types/auth.types'

export const fetchCsrfToken = async (): Promise<CsrfResponse> => {
  const response = await rawClient.get<CsrfResponse>('/auth/csrf')
  assertCsrfResponse(response.data)
  csrfManager.set(response.data.headerName, response.data.token)
  return response.data
}

export const ensureCsrfToken = async (
  force = false,
): Promise<CsrfResponse> => {
  const existing = csrfManager.get()
  if (existing && !force) {
    return { headerName: existing.headerName, token: existing.token }
  }
  return fetchCsrfToken()
}
