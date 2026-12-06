import { useMemo, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Copy } from 'lucide-react'
import { cn } from '../../utils/cn'
import { Button } from './Button'

const stringify = (value: unknown): string => {
  if (value === undefined) {
    return 'undefined'
  }

  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

export const CopyButton = ({
  value,
  label = 'Copy',
  className,
}: {
  value: string
  label?: string
  className?: string
}) => {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => void copy()}
      className={cn('text-[11px]', className)}
      leftIcon={
        copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-500" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )
      }
    >
      {copied ? 'Copied' : label}
    </Button>
  )
}

export const JsonViewer = ({
  value,
  expandable = false,
  defaultOpen = true,
  maxHeight = '20rem',
  emptyLabel = 'No content',
  className,
}: {
  value: unknown
  expandable?: boolean
  defaultOpen?: boolean
  maxHeight?: string
  emptyLabel?: string
  className?: string
}) => {
  const [open, setOpen] = useState(defaultOpen)
  const text = useMemo(() => stringify(value), [value])
  const isEmpty =
    value === undefined ||
    value === null ||
    text === '{}' ||
    text === '[]' ||
    text === '""'

  if (isEmpty) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-400 dark:border-white/10 dark:text-slate-500">
        {emptyLabel}
      </p>
    )
  }

  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-slate-200 bg-slate-50/90 dark:border-white/10 dark:bg-black/30',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 px-2.5 py-1.5 dark:border-white/8">
        {expandable ? (
          <button
            type="button"
            onClick={() => setOpen((current) => !current)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            aria-expanded={open}
          >
            {open ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
            {open ? 'Collapse JSON' : 'Expand JSON'}
          </button>
        ) : (
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
            JSON
          </span>
        )}
        <CopyButton value={text} />
      </div>
      {open ? (
        <pre
          className="mono overflow-auto whitespace-pre-wrap break-words p-3 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300"
          style={{ maxHeight }}
        >
          {text}
        </pre>
      ) : null}
    </div>
  )
}
