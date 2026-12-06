import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

export type BadgeTone =
  | 'neutral'
  | 'brand'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'

const tones: Record<BadgeTone, string> = {
  neutral:
    'bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-white/8 dark:text-slate-300 dark:ring-white/10',
  brand:
    'bg-violet-500/10 text-violet-700 ring-violet-500/20 dark:text-violet-300 dark:ring-violet-400/20',
  success:
    'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-400/20',
  warning:
    'bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-300 dark:ring-amber-400/20',
  danger:
    'bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:text-rose-300 dark:ring-rose-400/20',
  info: 'bg-sky-500/10 text-sky-700 ring-sky-500/20 dark:text-sky-300 dark:ring-sky-400/20',
}

export const Badge = ({
  children,
  tone = 'neutral',
  className,
  title,
}: {
  children: ReactNode
  tone?: BadgeTone
  className?: string
  title?: string
}) => (
  <span
    title={title}
    className={cn(
      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide ring-1 ring-inset',
      tones[tone],
      className,
    )}
  >
    {children}
  </span>
)
