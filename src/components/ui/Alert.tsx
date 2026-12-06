import type { ReactNode } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
} from 'lucide-react'
import { cn } from '../../utils/cn'

export type AlertTone = 'info' | 'success' | 'warning' | 'error'

const styles: Record<
  AlertTone,
  { wrapper: string; icon: ReactNode }
> = {
  info: {
    wrapper:
      'border-sky-500/25 bg-sky-500/8 text-sky-800 dark:text-sky-200',
    icon: <Info className="h-4 w-4" />,
  },
  success: {
    wrapper:
      'border-emerald-500/25 bg-emerald-500/8 text-emerald-800 dark:text-emerald-200',
    icon: <CheckCircle2 className="h-4 w-4" />,
  },
  warning: {
    wrapper:
      'border-amber-500/25 bg-amber-500/8 text-amber-800 dark:text-amber-200',
    icon: <AlertTriangle className="h-4 w-4" />,
  },
  error: {
    wrapper: 'border-rose-500/25 bg-rose-500/8 text-rose-800 dark:text-rose-200',
    icon: <AlertCircle className="h-4 w-4" />,
  },
}

export const Alert = ({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: AlertTone
  title?: string
  children?: ReactNode
  className?: string
}) => {
  const style = styles[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex gap-3 rounded-xl border px-3.5 py-3 text-xs leading-relaxed',
        style.wrapper,
        className,
      )}
    >
      <span className="mt-0.5 shrink-0">{style.icon}</span>
      <div className="min-w-0 space-y-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="opacity-90">{children}</div> : null}
      </div>
    </div>
  )
}
