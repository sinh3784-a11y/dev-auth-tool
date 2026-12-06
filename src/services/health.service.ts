import { apiClient } from '../api/axios'

export interface HealthResponse {
  status: string
  service: string
}

export const healthService = {
  async check(signal?: AbortSignal): Promise<HealthResponse> {
    const response = await apiClient.get<HealthResponse>('/health', {
      skipAuth: true,
      skipRefresh: true,
      signal,
    })
    if (typeof response.data?.status !== 'string' || typeof response.data?.service !== 'string') {
      throw new Error('The backend returned an invalid health response.')
    }
    return response.data
  },
}
