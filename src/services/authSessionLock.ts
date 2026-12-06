// The refresh cookie is shared by tabs on this origin.
let pending: Promise<unknown> = Promise.resolve()

export const withAuthSessionLock = <T>(operation: () => Promise<T>): Promise<T> => {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request('cinema-auth-session', operation)
  }
  const next = pending.then(operation)
  pending = next.catch(() => undefined)
  return next
}

const channel = typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function'
  ? new window.BroadcastChannel('cinema-auth-session')
  : null

export const notifySessionChanged = () => channel?.postMessage('session-changed')

export const onRemoteSessionChanged = (callback: () => void) => {
  channel?.addEventListener('message', callback)
  return () => channel?.removeEventListener('message', callback)
}

export const singleFlight = <T>(operation: () => Promise<T>) => {
  let active: Promise<T> | null = null
  return () => {
    active ??= operation().finally(() => { active = null })
    return active
  }
}
