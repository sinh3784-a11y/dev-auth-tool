import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../utils/cn'

export const Card = ({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) => (
  <section className={cn('surface', className)} {...props}>
    {children}
  </section>
)

export const CardHeader = ({
  title,
  description,
  actions,
  className,
  children,
}: {
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  className?: string
  children?: ReactNode
}) => (
  <div
    className={cn(
      'flex flex-col gap-3 border-b border-slate-200/80 px-5 py-4 sm:flex-row sm:items-start sm:justify-between dark:border-white/8',
      className,
    )}
  >
    <div className="min-w-0">
      {title ? (
        <h2 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {title}
        </h2>
      ) : null}
      {description ? (
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {description}
        </p>
      ) : null}
      {children}
    </div>
    {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
  </div>
)

export const CardBody = ({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('p-5', className)} {...props}>
    {children}
  </div>
)
