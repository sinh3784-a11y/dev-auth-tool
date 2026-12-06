const deadlines = new Map<string, number>()
const listeners = new Set<() => void>()
const authPath = (url: string) => url.split('?')[0].replace(/^.*\/api\/v1(?=\/)/, '')

export const retryAfterDeadline = (value: string | undefined, now = Date.now()): number | null => {
  if (!value) return null
  const deadline = /^\d+$/.test(value.trim()) ? now + Number(value) * 1000 : Date.parse(value)
  return Number.isFinite(deadline) ? deadline : null
}

export const observeRateLimit = (url: string, retryAfter?: string) => {
  const deadline = retryAfterDeadline(retryAfter)
  if (deadline === null) return
  const path = authPath(url)
  deadlines.set(path, Math.max(deadline, deadlines.get(path) ?? 0))
  listeners.forEach((listener) => listener())
}

export const getCooldownDeadline = (url: string) => deadlines.get(authPath(url)) ?? null

export const subscribeCooldown = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const enforceCooldown = (url: string) => {
  const seconds = Math.ceil(((getCooldownDeadline(url) ?? 0) - Date.now()) / 1000)
  if (seconds > 0) throw new Error(`This endpoint is cooling down. Try again in ${seconds} seconds.`)
}
