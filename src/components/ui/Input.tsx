import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../utils/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean
  leftIcon?: ReactNode
  rightElement?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid, leftIcon, rightElement, ...props }, ref) => (
    <div className="relative">
      {leftIcon ? (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500">
          {leftIcon}
        </span>
      ) : null}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          'h-10 w-full rounded-xl border bg-white/80 px-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-violet-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white/[0.04] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-white/[0.06]',
          leftIcon ? 'pl-9' : '',
          rightElement ? 'pr-10' : '',
          invalid
            ? 'border-rose-400 focus:border-rose-400 focus:ring-rose-500/20 dark:border-rose-500/60'
            : 'border-slate-300 dark:border-white/10',
          className,
        )}
        {...props}
      />
      {rightElement ? (
        <span className="absolute right-2 top-1/2 -translate-y-1/2">
          {rightElement}
        </span>
      ) : null}
    </div>
  ),
)

Input.displayName = 'Input'
