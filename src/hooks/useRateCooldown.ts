import { useSyncExternalStore } from 'react'
import { getCooldownDeadline, subscribeCooldown } from '../services/rateCooldown'
import { useCountdown } from './useCountdown'

export const useRateCooldown = (path: string) => {
  const deadline = useSyncExternalStore(subscribeCooldown, () => getCooldownDeadline(path))
  const { remainingSeconds } = useCountdown(deadline)
  return remainingSeconds
}
