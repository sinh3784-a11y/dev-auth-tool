import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { toast } from 'sonner'
import { notifySessionChanged, onRemoteSessionChanged } from '../services/authSessionLock'
import { env } from '../config/env'
import { authApi } from '../api/auth.api'
import { userApi } from '../api/user.api'
import { refreshAccessToken } from '../api/axios'
import type { AuthResponse, LoginRequest } from '../types/auth.types'
import type { User } from '../types/user.types'
import { parseApiError } from '../utils/errors'
import { decodeJwt, tokenFingerprint } from '../utils/jwt'
import { tokenStore } from '../utils/tokenStore'

type RestorationStatus = 'Pending' | 'Restored' | 'No session' | 'Unavailable' | 'Disabled'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export interface AuthContextValue {
  restorationStatus: RestorationStatus
  status: AuthStatus
  user: User | null
  expiresAt: number | null
  tokenFingerprint: string
  hasRefreshSession: boolean
  isAuthenticated: boolean
  isAdmin: boolean
  login: (payload: LoginRequest) => Promise<AuthResponse>
  logout: () => Promise<void>
  logoutAll: () => Promise<void>
  refreshSession: () => Promise<AuthResponse>
  fetchCurrentUser: () => Promise<User>
  clearSession: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [restorationStatus, setRestorationStatus] = useState<RestorationStatus>(env.isProduction ? 'Disabled' : 'Pending')
  const [status, setStatus] = useState<AuthStatus>(env.isProduction ? 'unauthenticated' : 'loading')
  const [user, setUser] = useState<User | null>(null)
  const [expiresAt, setExpiresAt] = useState<number | null>(null)
  const [hasRefreshSession, setHasRefreshSession] = useState(
    () => tokenStore.hasRefreshSession(),
  )
  const bootstrapped = useRef(false)
  const mounted = useRef(true)

  const clearSession = useCallback(() => {
    tokenStore.clear('Signed out')
    notifySessionChanged()
    setUser(null)
    setStatus('unauthenticated')
    setExpiresAt(null)
    setHasRefreshSession(false)
  }, [])

  const refreshSession = authApi.refresh
  const login = authApi.login
  const logout = authApi.logout
  const logoutAll = authApi.logoutAll

  useEffect(() => onRemoteSessionChanged(() => {
    tokenStore.clear('The browser session changed in another tab. Sign in again to continue.')
  }), [])

  const fetchCurrentUser = useCallback(async () => {
    const current = await userApi.getMe()
    if (mounted.current && decodeJwt(tokenStore.getAccessToken())?.sub === String(current.id)) {
      setUser(current)
      setExpiresAt(tokenStore.getExpiresAt())
    }
    return current
  }, [])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    const unsubscribe = tokenStore.subscribe((event) => {
      setExpiresAt(tokenStore.getExpiresAt())
      setHasRefreshSession(tokenStore.hasRefreshSession())

      if (event.user) {
        setUser(event.user)
        setStatus('authenticated')
      }

      if (event.type === 'cleared') {
        setUser(null)
        setStatus('unauthenticated')
        if (
          event.reason &&
          event.reason !== 'Signed out' &&
          event.reason !== 'Signed out of all sessions'
        ) {
          toast.error(event.reason)
        }
      }
    })

    return unsubscribe
  }, [])

  useEffect(() => {
    if (bootstrapped.current) {
      return
    }
    bootstrapped.current = true

    const restore = async () => {
      try {
        await refreshAccessToken()
        if (mounted.current) setRestorationStatus('Restored')
      } catch (error) {
        if (mounted.current) setRestorationStatus(parseApiError(error).status === 401 ? 'No session' : 'Unavailable')
        if (mounted.current && !tokenStore.hasRefreshSession()) {
          setUser(null)
          setStatus('unauthenticated')
          setExpiresAt(null)
          setHasRefreshSession(false)
        }
      }
    }

    if (!env.isProduction) void restore()
  }, [])

  useEffect(() => {
    if (status !== 'authenticated' || !expiresAt) {
      return
    }

    const timer = window.setTimeout(() => {
      void refreshSession().catch(() => undefined)
    }, Math.max(expiresAt - Date.now() - 60_000, 5_000))
    return () => window.clearTimeout(timer)
  }, [status, expiresAt, refreshSession])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      restorationStatus,
      user,
      expiresAt,
      tokenFingerprint: tokenFingerprint(tokenStore.getAccessToken()),
      hasRefreshSession,
      isAuthenticated: status === 'authenticated',
      isAdmin: user?.role === 'ADMIN',
      login,
      logout,
      logoutAll,
      refreshSession,
      fetchCurrentUser,
      clearSession,
    }),
    [
      status,
      restorationStatus,
      user,
      expiresAt,
      hasRefreshSession,
      login,
      logout,
      logoutAll,
      refreshSession,
      fetchCurrentUser,
      clearSession,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
