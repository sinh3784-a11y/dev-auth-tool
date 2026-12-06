import { beforeEach, describe, expect, it, vi } from 'vitest'
import { tokenStore } from './tokenStore'

const base64Url = (value: string): string =>
  btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const makeToken = (exp: number): string =>
  `${base64Url(JSON.stringify({ alg: 'none' }))}.${base64Url(
    JSON.stringify({ exp }),
  )}.signature`

describe('tokenStore', () => {
  beforeEach(() => {
    tokenStore.clear()
  })

  it('stores access tokens in memory only', () => {
    const token = makeToken(Math.floor(Date.now() / 1000) + 900)
    tokenStore.setSession(token, 900)

    expect(tokenStore.getAccessToken()).toBe(token)
    expect(tokenStore.hasRefreshSession()).toBe(true)
    expect(tokenStore.getExpiresAt()).toBeGreaterThan(Date.now())
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(sessionStorage.getItem('accessToken')).toBeNull()
  })

  it('marks a refresh session present without replacing the token', () => {
    const token = makeToken(Math.floor(Date.now() / 1000) + 900)
    tokenStore.setAccessToken(token, 900)
    expect(tokenStore.hasRefreshSession()).toBe(false)

    tokenStore.markRefreshSessionPresent()
    expect(tokenStore.hasRefreshSession()).toBe(true)
    expect(tokenStore.getAccessToken()).toBe(token)
  })

  it('clears all state and notifies subscribers of the reason', () => {
    const token = makeToken(Math.floor(Date.now() / 1000) + 900)
    const listener = vi.fn()
    const unsubscribe = tokenStore.subscribe(listener)

    tokenStore.setSession(token, 900)
    expect(listener).toHaveBeenCalledWith({ type: 'updated' })

    tokenStore.clear('Session expired')
    expect(tokenStore.getAccessToken()).toBeNull()
    expect(tokenStore.getExpiresAt()).toBeNull()
    expect(tokenStore.hasRefreshSession()).toBe(false)
    expect(listener).toHaveBeenLastCalledWith({
      type: 'cleared',
      reason: 'Session expired',
    })

    unsubscribe()
    tokenStore.clear()
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
