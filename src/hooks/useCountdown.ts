import { useEffect, useState } from 'react'
import { formatCountdown } from '../utils/format'

export interface CountdownState {
  remainingMs: number
  remainingSeconds: number
  formatted: string
  expired: boolean
}

export const useCountdown = (target: number | null): CountdownState => {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!target) {
      return
    }
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [target])

  if (!target) {
    return {
      remainingMs: 0,
      remainingSeconds: 0,
      formatted: '—',
      expired: true,
    }
  }

  const remainingMs = Math.max(0, target - now)
  const remainingSeconds = Math.ceil(remainingMs / 1000)

  return {
    remainingMs,
    remainingSeconds,
    formatted: formatCountdown(remainingSeconds),
    expired: remainingMs <= 0,
  }
}
