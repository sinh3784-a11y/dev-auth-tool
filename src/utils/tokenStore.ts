import type { User } from '../types/user.types'
import { expiresAtFromToken } from './jwt'

export type TokenEventType = 'updated' | 'cleared'

export interface TokenEvent {
  type: TokenEventType
  reason?: string
  user?: User
}

type TokenListener = (event: TokenEvent) => void

let accessToken: string | null = null
let expiresAt: number | null = null
let refreshSessionPresent = false

const listeners = new Set<TokenListener>()

const notify = (event: TokenEvent): void => {
  listeners.forEach((listener) => listener(event))
}

const applyToken = (
  token: string,
  expiresInSeconds?: number,
  user?: User,
): void => {
  accessToken = token
  expiresAt = expiresAtFromToken(token, expiresInSeconds)
  notify({ type: 'updated', user })
}

export const tokenStore = {
  getAccessToken(): string | null {
    return accessToken
  },

  getExpiresAt(): number | null {
    return expiresAt
  },

  hasRefreshSession(): boolean {
    return refreshSessionPresent
  },

  setSession(token: string, expiresInSeconds?: number, user?: User): void {
    refreshSessionPresent = true
    applyToken(token, expiresInSeconds, user)
  },

  setAccessToken(token: string, expiresInSeconds?: number): void {
    applyToken(token, expiresInSeconds)
  },

  markRefreshSessionPresent(): void {
    refreshSessionPresent = true
  },

  clear(reason?: string): void {
    accessToken = null
    expiresAt = null
    refreshSessionPresent = false
    notify({ type: 'cleared', reason })
  },

  subscribe(listener: TokenListener): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
