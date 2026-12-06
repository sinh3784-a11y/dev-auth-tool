import type { LucideIcon } from 'lucide-react'
import { Skeleton } from './Skeleton'
import { cn } from '../../utils/cn'

type StatTone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral'

const toneStyles: Record<StatTone, string> = {
  brand: 'bg-violet-500/10 text-violet-600 dark:text-violet-300',
  success: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300',
  warning: 'bg-amber-500/10 text-amber-600 dark:text-amber-300',
  danger: 'bg-rose-500/10 text-rose-600 dark:text-rose-300',
  neutral: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
}

export const StatCard = ({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
  loading = false,
}: {
  label: string
  value: string
  hint?: string
  icon: LucideIcon
  tone?: StatTone
  loading?: boolean
}) => (
  <div className="surface p-4">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          {label}
        </p>
        {loading ? (
          <Skeleton className="mt-2 h-6 w-24" />
        ) : (
          <p className="mt-1.5 truncate text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>
        )}
        {hint ? (
          <p className="mt-1 truncate text-[11px] text-slate-400 dark:text-slate-500">
            {hint}
          </p>
        ) : null}
      </div>
      <span
        className={cn(
          'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
          toneStyles[tone],
        )}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
    </div>
  </div>
)
