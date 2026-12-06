import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  CircleSlash,
  Database,
  FlaskConical,
  KeyRound,
  MailCheck,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
  Users,
  XCircle,
} from 'lucide-react'
import { Alert } from '../components/ui/Alert'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { StatCard } from '../components/ui/StatCard'
import { PageHeader } from '../components/ui/PageHeader'
import { env } from '../config/env'
import { useApiLogs } from '../hooks/useApiLogs'
import { useAuth } from '../hooks/useAuth'
import { parseApiError } from '../utils/errors'
import { useCountdown } from '../hooks/useCountdown'
import { useTestResults } from '../hooks/useTestResults'
import { AUTH_TEST_CASES } from '../services/authTestSuite'
import { healthService } from '../services/health.service'
import { mailpitService } from '../services/mailpit.service'
import { formatDuration, formatTime } from '../utils/format'
import { HttpStatusPill } from '../components/ui/StatusPill'

type HealthState = 'loading' | 'up' | 'down'

const quickLinks = [
  { to: '/profile', title: 'My Profile', description: 'View your account and edit your name.', icon: Users },
  { to: '/change-password', title: 'Change Password', description: 'Update your password and revoke existing sessions.', icon: KeyRound },
  { to: '/admin', title: 'User Management', description: 'Search accounts and manage eligible users.', icon: Users },
  { to: '/rate-limiting', title: 'Rate Limiting Lab', description: 'Inspect cooldowns and service errors.', icon: ShieldCheck },
  { to: '/api-logs', title: 'API Inspector', description: 'Inspect sanitized request and response details.', icon: Server },
  {
    to: '/register',
    title: 'Register',
    description: 'Create a dedicated test account against the real backend.',
    icon: Users,
  },
  {
    to: '/login',
    title: 'Login',
    description: 'Inspect the AuthResponse and in-memory access token.',
    icon: KeyRound,
  },
  {
    to: '/session',
    title: 'Session & tokens',
    description: 'Watch expiry, refresh rotation and stateless access tokens.',
    icon: Server,
  },
  {
    to: '/csrf',
    title: 'CSRF lab',
    description: 'Prove header enforcement on cookie-backed mutations.',
    icon: ShieldCheck,
  },
  {
    to: '/authorization',
    title: 'Authorization',
    description: 'Compare anonymous, authenticated and role-gated calls.',
    icon: ShieldCheck,
  },
  {
    to: '/test-suite',
    title: 'Test suite',
    description: 'Run the ordered authentication test catalog.',
    icon: FlaskConical,
  },
]

export const DashboardPage = () => {
  const { status, user, expiresAt, isAuthenticated } = useAuth()
  const { results } = useTestResults()
  const { logs } = useApiLogs()
  const countdown = useCountdown(expiresAt)
  const [health, setHealth] = useState<HealthState>('loading')
  const [healthDetail, setHealthDetail] = useState<string>('')
  const [checking, setChecking] = useState(true)
  const [mailpit, setMailpit] = useState<'unknown' | 'online' | 'offline'>(
    'unknown',
  )

  const checkHealth = useCallback((signal?: AbortSignal) =>
    healthService.check(signal).then((response) => {
      if (signal?.aborted) return
      setHealth(response.status === 'UP' ? 'up' : 'down')
      setHealthDetail(`${response.status} · ${response.service}`)
    }).catch((error: unknown) => {
      if (signal?.aborted) return
      setHealth('down')
      setHealthDetail(parseApiError(error).message)
    }).finally(() => {
      if (!signal?.aborted) setChecking(false)
    }), [])

  useEffect(() => {
    const controller = new AbortController()

    void checkHealth(controller.signal)
    if (env.mailpitUrl) void mailpitService.isAvailable().then((online) => {
      if (!controller.signal.aborted) {
        setMailpit(online ? 'online' : 'offline')
      }
    })
    return () => {
      controller.abort()
    }
  }, [checkHealth])

  const testSummary = useMemo(() => {
    const ids = new Set(AUTH_TEST_CASES.map((test) => test.id))
    const counts = { passed: 0, failed: 0, skipped: 0, 'not-run': 0 }
    let total = 0

    ids.forEach((id) => {
      total += 1
      const result = results[id]
      if (!result || result.status === 'not-run' || result.status === 'running') {
        counts['not-run'] += 1
      } else if (result.status === 'passed') {
        counts.passed += 1
      } else if (result.status === 'failed') {
        counts.failed += 1
      } else if (result.status === 'skipped') {
        counts.skipped += 1
      }
    })

    const executed = counts.passed + counts.failed + counts.skipped
    const passRate =
      executed === 0 ? 0 : Math.round((counts.passed / executed) * 100)

    return { total, ...counts, executed, passRate }
  }, [results])

  const recentLogs = logs.slice(0, 6)
  const backendTone =
    health === 'up' ? 'success' : health === 'down' ? 'danger' : 'neutral'
  const sessionTone = isAuthenticated ? 'success' : 'neutral'
  const sessionLabel =
    status === 'loading'
      ? 'Restoring…'
      : isAuthenticated
        ? 'Authenticated'
        : 'Guest'

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Authentication testing dashboard"
        description="A contract-driven console for the Cinema Ticket Booking auth API. Every status shown here comes from real requests — no simulated success states."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setChecking(true)
              setHealth('loading')
              void checkHealth()
            }}
            loading={checking}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh health
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Backend"
          value={health === 'up' ? 'UP' : health === 'down' ? 'DOWN' : 'Checking'}
          hint={healthDetail || env.apiUrl}
          icon={Server}
          tone={backendTone}
          loading={health === 'loading'}
        />
        <StatCard
          label="Session"
          value={sessionLabel}
          hint={
            isAuthenticated && !countdown.expired
              ? `Access expires in ${countdown.formatted}`
              : isAuthenticated
                ? 'Access token expired'
                : 'No in-memory access token'
          }
          icon={ShieldCheck}
          tone={sessionTone}
          loading={status === 'loading'}
        />
        <StatCard
          label="Signed in as"
          value={user?.role ?? '—'}
          hint={user?.email ?? 'No active user'}
          icon={Users}
          tone={user ? (user.role === 'ADMIN' ? 'danger' : 'brand') : 'neutral'}
        />
        <StatCard
          label="Test pass rate"
          value={testSummary.passed + testSummary.failed ? `${testSummary.passRate}%` : '—'}
          hint={`${testSummary.passed} passed · ${testSummary.failed} failed · ${testSummary.skipped} skipped`}
          icon={FlaskConical}
          tone={
            testSummary.failed > 0
              ? 'danger'
              : testSummary.passed > 0
                ? 'success'
                : 'neutral'
          }
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
        <Card>
          <CardHeader
            title="Test catalog"
            description="Persisted result summaries only. Full evidence lives in the test suite and API inspector."
            actions={
              <Link
                to="/test-suite"
                className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:underline dark:text-violet-400"
              >
                Open suite <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <SummaryTile
                icon={CheckCircle2}
                label="Passed"
                value={testSummary.passed}
                tone="text-emerald-600 dark:text-emerald-300"
              />
              <SummaryTile
                icon={XCircle}
                label="Failed"
                value={testSummary.failed}
                tone="text-rose-600 dark:text-rose-300"
              />
              <SummaryTile
                icon={CircleSlash}
                label="Skipped"
                value={testSummary.skipped}
                tone="text-amber-600 dark:text-amber-300"
              />
              <SummaryTile
                icon={FlaskConical}
                label="Not run"
                value={testSummary['not-run']}
                tone="text-slate-500 dark:text-slate-300"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {testSummary.executed} of {testSummary.total} tests executed
                </span>
                <span>{testSummary.passed + testSummary.failed
                  ? `${testSummary.passRate}% pass rate`
                  : 'No pass/fail results'}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                  style={{ width: `${testSummary.passRate}%` }}
                />
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <InfoRow
                icon={Database}
                label="Access tokens"
                value="In memory only"
              />
              <InfoRow
                icon={KeyRound}
                label="Refresh token"
                value="HttpOnly cookie"
              />
              <InfoRow
                icon={ShieldCheck}
                label="CSRF header"
                value="X-XSRF-TOKEN"
              />
              {env.mailpitUrl && <InfoRow
                icon={MailCheck}
                label="Mailpit"
                value={
                  mailpit === 'online'
                    ? 'Reachable'
                    : mailpit === 'offline'
                      ? 'Offline'
                      : 'Checking…'
                }
              />}
            </div>
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Environment" />
            <CardBody className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <Row label="API base" value={env.apiUrl} mono />
              <Row label="Observed HTTP 429" value={String(logs.filter((entry) => entry.status === 429).length)} />
              <Row label="Observed HTTP 503" value={String(logs.filter((entry) => entry.status === 503).length)} />
              {env.mailpitUrl && <Row label="Mailpit" value={env.mailpitUrl} mono />}
              <Row label="Mode" value={env.appEnv.toUpperCase()} />
              {env.apiOrigin && <p className="break-all">Backend target {env.apiOrigin}{env.apiUrl}</p>}
              <Alert
                tone={env.apiUrl.startsWith('http') ? 'warning' : 'success'}
                className="mt-2"
              >
                {env.apiUrl.startsWith('http')
                  ? 'Cross-origin base URL detected. Cookie/CSRF flows need the same-origin Vite proxy.'
                  : 'API requests use a same-origin path.'}
              </Alert>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Session detail" />
            <CardBody className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <Row
                label="Status"
                value={status}
                tone={isAuthenticated ? 'success' : 'neutral'}
              />
              <Row label="Remaining" value={countdown.formatted} mono />
              <Row
                label="Role"
                value={user?.role ?? '—'}
                tone={user ? 'brand' : 'neutral'}
              />
              {!isAuthenticated ? (
                <Link
                  to="/login"
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-violet-600 hover:underline dark:text-violet-400"
                >
                  Sign in to start <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </CardBody>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Quick start"
          description="Each lab calls the real endpoint and records the evidence in the API inspector."
        />
        <CardBody>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickLinks.filter((link) => link.to !== '/admin' || user?.role === 'ADMIN').map((link) => {
              const Icon = link.icon
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className="group flex items-start gap-3 rounded-xl border border-slate-200/80 p-3 transition hover:border-violet-300 hover:bg-violet-500/[0.04] dark:border-white/8 dark:hover:border-violet-500/40"
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-300">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {link.title}
                      <ArrowRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {link.description}
                    </span>
                  </span>
                </Link>
              )
            })}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Recent API activity"
          description="Sanitized request/response log. Authorization, cookie and token values are redacted."
          actions={
            <Link
              to="/api-logs"
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:underline dark:text-violet-400"
            >
              Inspect all <Terminal className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <CardBody>
          {recentLogs.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No requests yet"
              description="Start with the health check, registration or login. Requests appear here as soon as they happen."
            />
          ) : (
            <ul className="divide-y divide-slate-200/70 dark:divide-white/8">
              {recentLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex flex-wrap items-center gap-2 py-2.5 text-xs first:pt-0 last:pb-0"
                >
                  <Badge tone="neutral" className="mono">
                    {log.method}
                  </Badge>
                  <span className="mono min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">
                    {log.url}
                  </span>
                  <HttpStatusPill status={log.status} />
                  <span className="mono text-[10px] text-slate-400 dark:text-slate-500">
                    {formatDuration(log.durationMs)}
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">
                    {formatTime(log.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader title="Backend contract notes" />
          <CardBody className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <p>
              Roles are <span className="mono">ADMIN</span>,{' '}
              <span className="mono">STAFF</span> and{' '}
              <span className="mono">CUSTOMER</span>. There is no{' '}
              <span className="mono">USER</span> role in the backend.
            </p>
            <p>
              <span className="mono">UserResponse</span> does not expose{' '}
              <span className="mono">emailVerified</span>, so verification state
              is inferred only from login behavior and consumed tokens.
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Safety posture" />
          <CardBody className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <p>
              Destructive tests require confirmation and only use generated,
              dedicated accounts. The UI never fabricates JWTs or admin tokens.
            </p>
            <p>
              If a check cannot be performed safely from the browser, it is
              reported as skipped with the reason instead of a fake pass.
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

const SummaryTile = ({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof CheckCircle2
  label: string
  value: number
  tone: string
}) => (
  <div className="surface-muted flex items-center gap-2.5 p-3">
    <Icon className={`h-4 w-4 ${tone}`} aria-hidden="true" />
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
        {value}
      </p>
    </div>
  </div>
)

const InfoRow = ({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Database
  label: string
  value: string
}) => (
  <div className="flex items-center gap-2 text-xs">
    <Icon className="h-3.5 w-3.5 shrink-0 text-violet-500" aria-hidden="true" />
    <span className="text-slate-500 dark:text-slate-400">{label}</span>
    <span className="ml-auto font-semibold text-slate-700 dark:text-slate-200">
      {value}
    </span>
  </div>
)

const Row = ({
  label,
  value,
  mono = false,
  tone = 'neutral',
}: {
  label: string
  value: string
  mono?: boolean
  tone?: 'success' | 'brand' | 'neutral'
}) => (
  <div className="flex items-center justify-between gap-3">
    <span className="text-slate-500 dark:text-slate-400">{label}</span>
    <Badge
      tone={tone === 'success' ? 'success' : tone === 'brand' ? 'brand' : 'neutral'}
    >
      <span className={mono ? 'mono text-[10px]' : ''}>{value}</span>
    </Badge>
  </div>
)
