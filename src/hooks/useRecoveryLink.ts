import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

export const useRecoveryLink = () => {
  const [params, setParams] = useSearchParams()
  const [link] = useState(() => ({ token: params.get('token') ?? '', email: params.get('email') ?? '' }))
  useEffect(() => {
    if (!params.has('token') && !params.has('email')) return
    const clean = new URLSearchParams(params)
    clean.delete('token')
    clean.delete('email')
    setParams(clean, { replace: true })
  }, [params, setParams])
  return link
}
