import { Loader2 } from 'lucide-react'
import { cn } from '../../utils/cn'

export const Spinner = ({
  className,
  label = 'Loading',
}: {
  className?: string
  label?: string
}) => (
  <span className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
    <Loader2 className={cn('h-4 w-4 animate-spin', className)} aria-hidden="true" />
    <span>{label}</span>
  </span>
)
