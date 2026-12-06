import { cn } from '../../utils/cn'

export interface TabItem<T extends string> {
  id: T
  label: string
  count?: number
}

export const Tabs = <T extends string>({
  items,
  value,
  onChange,
}: {
  items: TabItem<T>[]
  value: T
  onChange: (value: T) => void
}) => (
  <div
    role="tablist"
    className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/70 p-1 dark:border-white/8 dark:bg-white/[0.03]"
  >
    {items.map((item) => (
      <button
        key={item.id}
        type="button"
        role="tab"
        aria-selected={value === item.id}
        onClick={() => onChange(item.id)}
        className={cn(
          'rounded-lg px-3 py-1.5 text-xs font-semibold transition',
          value === item.id
            ? 'bg-white text-slate-900 shadow-sm dark:bg-white/10 dark:text-white'
            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
        )}
      >
        {item.label}
        {typeof item.count === 'number' ? (
          <span className="ml-1.5 text-[10px] opacity-70">{item.count}</span>
        ) : null}
      </button>
    ))}
  </div>
)
