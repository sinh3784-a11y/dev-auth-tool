import { useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Search,
  Terminal,
  Trash2,
} from 'lucide-react'
import { Badge, type BadgeTone } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input } from '../components/ui/Input'
import { CopyButton, JsonViewer } from '../components/ui/JsonViewer'
import { PageHeader } from '../components/ui/PageHeader'
import { HttpStatusPill } from '../components/ui/StatusPill'
import { useApiLogs } from '../hooks/useApiLogs'
import type { ApiLogEntry } from '../types/api.types'
import { formatDuration, formatTime } from '../utils/format'

type MethodFilter = 'ALL' | 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
type StatusFilter = 'all' | 'success' | 'client' | 'server' | 'network'

const methodTones: Record<string, BadgeTone> = {
  GET: 'info',
  POST: 'brand',
  PUT: 'warning',
  PATCH: 'warning',
  DELETE: 'danger',
}

const matchesStatus = (status: number | null, filter: StatusFilter): boolean => {
  if (filter === 'all') {
    return true
  }
  if (filter === 'network') {
    return status === null
  }
  if (status === null) {
    return false
  }
  if (filter === 'success') {
    return status >= 200 && status < 400
  }
  if (filter === 'client') {
    return status >= 400 && status < 500
  }
  return status >= 500
}

export const ApiLogsPage = () => {
  const { logs, clearLogs } = useApiLogs()
  const [method, setMethod] = useState<MethodFilter>('ALL')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const stats = useMemo(() => {
    let successful = 0
    let failed = 0
    logs.forEach((entry) => {
      if (entry.status !== null && entry.status >= 200 && entry.status < 400) {
        successful += 1
      } else {
        failed += 1
      }
    })
    return { total: logs.length, successful, failed }
  }, [logs])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return logs.filter((entry) => {
      const methodMatch = method === 'ALL' || entry.method === method
      const statusMatch = matchesStatus(entry.status, status)
      const queryMatch =
        !needle ||
        entry.url.toLowerCase().includes(needle) ||
        entry.method.toLowerCase().includes(needle) ||
        String(entry.status ?? '').includes(needle)
      return methodMatch && statusMatch && queryMatch
    })
  }, [logs, method, status, query])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Developer"
        title="API inspector"
        description="Every Axios request and response, sanitized. Authorization, cookie and token values are redacted before they reach this view."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              clearLogs()
              setSelectedId(null)
            }}
            disabled={logs.length === 0}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
          >
            Clear log
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="surface p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Total requests
          </p>
          <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">
            {stats.total}
          </p>
        </div>
        <div className="surface p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Successful
          </p>
          <p className="mt-1 text-lg font-semibold text-emerald-600 dark:text-emerald-300">
            {stats.successful}
          </p>
        </div>
        <div className="surface p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Errors / network
          </p>
          <p className="mt-1 text-lg font-semibold text-rose-600 dark:text-rose-300">
            {stats.failed}
          </p>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Request log"
          description={`${filtered.length} of ${logs.length} entries shown · newest first`}
        />
        <CardBody className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                className="pl-9"
                placeholder="Search by URL, method or status…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Search request log"
              />
            </div>
            <select
              value={method}
              onChange={(event) => setMethod(event.target.value as MethodFilter)}
              aria-label="Filter by method"
              className="h-10 rounded-xl border border-slate-300 bg-white/80 px-3 text-xs font-medium text-slate-700 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
            >
              {['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((value) => (
                <option key={value} value={value}>
                  {value === 'ALL' ? 'All methods' : value}
                </option>
              ))}
            </select>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as StatusFilter)}
              aria-label="Filter by status"
              className="h-10 rounded-xl border border-slate-300 bg-white/80 px-3 text-xs font-medium text-slate-700 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
            >
              <option value="all">All statuses</option>
              <option value="success">2xx / 3xx</option>
              <option value="client">4xx</option>
              <option value="server">5xx</option>
              <option value="network">Network error</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Terminal}
              title={logs.length === 0 ? 'No requests logged yet' : 'No matches'}
              description={
                logs.length === 0
                  ? 'Interact with any lab to capture real traffic here.'
                  : 'Adjust the method, status or search filters.'
              }
            />
          ) : (
            <ul className="divide-y divide-slate-200/70 dark:divide-white/8">
              {filtered.map((entry) => (
                <LogRow
                  key={entry.id}
                  entry={entry}
                  open={selectedId === entry.id}
                  onToggle={() =>
                    setSelectedId((current) =>
                      current === entry.id ? null : entry.id,
                    )
                  }
                />
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  )
}

const LogRow = ({
  entry,
  open,
  onToggle,
}: {
  entry: ApiLogEntry
  open: boolean
  onToggle: () => void
}) => (
  <li className="py-1">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="flex w-full flex-wrap items-center gap-2 rounded-lg px-1.5 py-2 text-left text-xs transition hover:bg-slate-100/70 dark:hover:bg-white/[0.03]"
    >
      {open ? (
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      ) : (
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      )}
      <Badge tone={methodTones[entry.method] ?? 'neutral'} className="mono">
        {entry.method}
      </Badge>
      <span className="mono min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">
        {entry.url}
      </span>
      <HttpStatusPill status={entry.status} />
      <span className="mono text-[10px] text-slate-400 dark:text-slate-500">
        {formatDuration(entry.durationMs)}
      </span>
      <span className="text-[10px] text-slate-400 dark:text-slate-500">
        {formatTime(entry.timestamp)}
      </span>
    </button>

    {open ? (
      <div className="space-y-3 border-l-2 border-violet-500/30 py-3 pl-4">
        <div className="flex items-center gap-3">
          <CopyButton value={JSON.stringify(entry, null, 2)} label="Copy sanitized exchange" />
          {entry.responseHeaders['retry-after'] && <span className="text-xs">Retry-After {entry.responseHeaders['retry-after']}</span>}
        </div>
        {entry.error ? (
          <p className="rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-[11px] text-rose-600 dark:text-rose-300">
            {entry.error}
          </p>
        ) : null}
        <div className="grid gap-3 lg:grid-cols-2">
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Request headers
            </p>
            <JsonViewer
              value={entry.requestHeaders}
              maxHeight="12rem"
              emptyLabel="No request headers captured"
            />
          </div>
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Response headers
            </p>
            <JsonViewer
              value={entry.responseHeaders}
              maxHeight="12rem"
              emptyLabel="No response headers captured"
            />
          </div>
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Request body
            </p>
            <JsonViewer
              value={entry.requestBody}
              maxHeight="12rem"
              emptyLabel="No request body"
            />
          </div>
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Response body
            </p>
            <JsonViewer
              value={entry.responseBody}
              maxHeight="12rem"
              emptyLabel="No response body"
            />
          </div>
        </div>
      </div>
    ) : null}
  </li>
)
