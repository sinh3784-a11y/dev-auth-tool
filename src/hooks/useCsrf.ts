import { useCallback, useState } from 'react'
import { fetchCsrfToken } from '../api/csrf.api'
import { parseApiError } from '../utils/errors'

export type CsrfStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface CsrfState {
  status: CsrfStatus
  headerName: string
  token: string | null
  error: string | null
  lastFetchedAt: string | null
}

const initialState: CsrfState = {
  status: 'idle',
  headerName: 'X-XSRF-TOKEN',
  token: null,
  error: null,
  lastFetchedAt: null,
}

export const useCsrf = () => {
  const [state, setState] = useState<CsrfState>(initialState)

  const fetchToken = useCallback(async () => {
    setState((current) => ({ ...current, status: 'loading', error: null }))
    try {
      const response = await fetchCsrfToken()
      setState({
        status: 'ready',
        headerName: response.headerName,
        token: response.token,
        error: null,
        lastFetchedAt: new Date().toISOString(),
      })
      return response
    } catch (error) {
      const parsed = parseApiError(error)
      setState((current) => ({
        ...current,
        status: 'error',
        token: null,
        error: parsed.message,
      }))
      return null
    }
  }, [])

  return { ...state, fetchToken }
}
