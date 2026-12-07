import { useLayoutEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

export const useRecoveryLink = (enabled = true) => {
  const { key, pathname, search, hash } = useLocation()
  const navigate = useNavigate()
  const [link, setLink] = useState({ key: '', token: '', email: '', invalidToken: false })
  const params = new URLSearchParams(search)
  const hasRecoveryParams = params.has('token') || params.has('email')

  // Keep the extracted value in component memory across the URL replacement.
  if (enabled && hasRecoveryParams && link.key !== key) {
    const tokens = params.getAll('token')
    const token = tokens.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(tokens[0]) ? tokens[0] : ''
    setLink({ key, token, email: params.get('email') ?? '', invalidToken: tokens.length > 0 && !token })
  }

  useLayoutEffect(() => {
    if (!hasRecoveryParams) return

    const clean = new URLSearchParams(search)
    clean.delete('token')
    clean.delete('email')
    const query = clean.toString()
    void navigate({ pathname, search: query ? `?${query}` : '', hash }, { replace: true })
  }, [hasRecoveryParams, hash, navigate, pathname, search])

  return link
}
