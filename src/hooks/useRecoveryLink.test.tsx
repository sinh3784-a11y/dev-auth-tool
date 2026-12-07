import { StrictMode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { useRecoveryLink } from './useRecoveryLink'

const Probe = ({ enabled }: { enabled: boolean }) => {
  const { token, invalidToken } = useRecoveryLink(enabled)
  return <output>{invalidToken ? 'invalid' : token ? 'loaded' : 'empty'}</output>
}

const openLink = (path: string, enabled = true) => {
  window.history.replaceState(null, '', path)
  render(<StrictMode><BrowserRouter><Probe enabled={enabled} /></BrowserRouter></StrictMode>)
}

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

const token = 'a'.repeat(43)

it('keeps a valid token in memory and replaces the recovery URL', () => {
  openLink(`/reset-password?token=${token}&email=test%40example.invalid&view=form#main`)
  expect(screen.getByRole('status').textContent).toBe('loaded')
  expect(window.location.search).toBe('?view=form')
  expect(window.location.hash).toBe('#main')
})

it('discards duplicate tokens', () => {
  openLink(`/verify-email?token=${token}&token=${token}`)
  expect(screen.getByRole('status').textContent).toBe('invalid')
  expect(window.location.search).toBe('')
})

it('scrubs links even when email features are disabled', () => {
  openLink(`/verify-email?token=${token}`, false)
  expect(screen.getByRole('status').textContent).toBe('empty')
  expect(window.location.search).toBe('')
})
