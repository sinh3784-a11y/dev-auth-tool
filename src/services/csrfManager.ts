const DEFAULT_HEADER_NAME = 'X-XSRF-TOKEN'

interface CsrfState {
  headerName: string
  token: string
  fetchedAt: number
}

let state: CsrfState | null = null

export const csrfManager = {
  set(headerName: string, token: string): void {
    state = {
      headerName: headerName || DEFAULT_HEADER_NAME,
      token,
      fetchedAt: Date.now(),
    }
  },

  get(): CsrfState | null {
    return state
  },

  getHeader(): Record<string, string> {
    return state ? { [state.headerName]: state.token } : {}
  },

  clear(): void {
    state = null
  },
}
