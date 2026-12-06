import { useCallback, useMemo, useState } from 'react'
import {
  Cookie,
  KeyRound,
  Play,
  RefreshCw,
  ShieldCheck,
  ShieldX,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert } from '../components/ui/Alert'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { HttpStatusPill } from '../components/ui/StatusPill'
import { withAuthSessionLock } from '../services/authSessionLock'
import { rawClient } from '../api/axios'
import { useAuth } from '../hooks/useAuth'
import { useCsrf } from '../hooks/useCsrf'
import { formatDateTime } from '../utils/format'

const CSRF_COOKIE = 'XSRF-TOKEN'

interface CheckResult {
  id: string
  label: string
  expected: string
  status: number | null
  passed: boolean
  detail: string
}

const mask = (value: string | null): string => value ? 'Present · redacted' : '—'

const readCookie = (name: string): string | null => {
  if (typeof document === 'undefined') {
    return null
  }
  const match = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

export const CsrfTestingPage = () => {
  const { hasRefreshSession } = useAuth()
  const { status, headerName, token, error, lastFetchedAt, fetchToken } =
    useCsrf()
  const [results, setResults] = useState<CheckResult[]>([])
  const [running, setRunning] = useState(false)

  const cookieValue = readCookie(CSRF_COOKIE)
  const cookiePresent = Boolean(cookieValue)

  const summary = useMemo(() => {
    const passed = results.filter((result) => result.passed).length
    return { passed, total: results.length }
  }, [results])

  const runChecks = useCallback(async () => {
    if (!window.confirm('Run three CSRF checks? The valid check can rotate the current refresh session.')) return
    await withAuthSessionLock(async () => {
      setRunning(true)
      setResults([])

      const csrf = await fetchToken()
      if (!csrf) {
        setRunning(false)
        toast.error('Could not fetch a CSRF token')
        return
      }

      const collected: CheckResult[] = []

      const callRefresh = async (
        id: string,
        label: string,
        expected: string,
        headers: Record<string, string>,
        verify: (status: number) => boolean,
      ) => {
        try {
          const response = await rawClient.post('/auth/refresh', null, {
            headers,
            validateStatus: () => true,
          })
          collected.push({
            id,
            label,
            expected,
            status: response.status,
            passed: verify(response.status),
            detail:
              verify(response.status)
                ? `HTTP ${response.status} matched the expected outcome`
                : `Expected ${expected}, received HTTP ${response.status}`,
          })
        } catch (requestError) {
          collected.push({
            id,
            label,
            expected,
            status: null,
            passed: false,
            detail:
              requestError instanceof Error
                ? requestError.message
                : 'Network error',
          })
        }
      }

      await callRefresh(
        'CSRF-1',
        'POST /auth/refresh with no CSRF header',
        'HTTP 403',
        {},
        (code) => code === 403,
      )

      await callRefresh(
        'CSRF-2',
        `POST /auth/refresh with invalid ${csrf.headerName}`,
        'HTTP 403',
        { [csrf.headerName]: 'invalid-csrf-token' },
        (code) => code === 403,
      )

      await callRefresh(
        'CSRF-3',
        `POST /auth/refresh with valid ${csrf.headerName}`,
        hasRefreshSession ? 'HTTP 200' : 'HTTP 401',
        { [csrf.headerName]: csrf.token },
        (code) => code === (hasRefreshSession ? 200 : 401),
      )

      setResults(collected)
      setRunning(false)

      const passed = collected.filter((result) => result.passed).length
      toast.success(`${passed}/${collected.length} CSRF checks matched`)
    })
  }, [fetchToken, hasRefreshSession])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Security lab"
        title="CSRF protection"
        description="The backend uses CookieCsrfTokenRepository. GET /auth/csrf returns the masked token in the body and sets the raw XSRF-TOKEN cookie."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void withAuthSessionLock(fetchToken)}
              loading={status === 'loading'}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Fetch token
            </Button>
            <Button
              size="sm"
              onClick={() => void runChecks()}
              loading={running}
              leftIcon={<Play className="h-3.5 w-3.5" />}
            >
              Run CSRF checks
            </Button>
          </div>
        }
      />

      <Alert tone="info" title="Why login and register are exempt">
        The backend explicitly ignores CSRF for{' '}
        <span className="mono">POST /auth/login</span> and{' '}
        <span className="mono">POST /auth/register</span>. Every other mutating
        auth route — refresh, logout, logout-all, verify-email,
        resend-verification, forgot-password and reset-password — requires the
        header.
      </Alert>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Token state"
            description="Token values are redacted."
            actions={
              <Badge
                tone={
                  status === 'ready'
                    ? 'success'
                    : status === 'error'
                      ? 'danger'
                      : 'neutral'
                }
              >
                {status}
              </Badge>
            }
          />
          <CardBody className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
            <Row label="Header name" value={headerName} mono />
            <Row label="Masked token" value={mask(token)} mono />
            <Row
              label={`${CSRF_COOKIE} cookie`}
              value={cookiePresent ? `present · ${cookieValue?.length ?? 0} chars` : 'absent'}
            />
            <Row label="Last fetched" value={formatDateTime(lastFetchedAt)} />
            {error ? <Alert tone="error">{error}</Alert> : null}
            <div className="flex items-start gap-2 pt-1">
              <Cookie className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <p>
                Spring exposes the cookie to JavaScript by design for the
                double-submit pattern. The refresh token remains HttpOnly and is
                a different cookie with a different scope.
              </p>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Header enforcement matrix"
            description="What the backend does with cookie-backed mutations."
          />
          <CardBody className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <MatrixRow
              label="CSRF header present and valid"
              result={hasRefreshSession ? '200 · rotated' : '401 · no session'}
              tone="success"
            />
            <MatrixRow label="CSRF header missing" result="403" tone="danger" />
            <MatrixRow label="CSRF header invalid" result="403" tone="danger" />
            <MatrixRow
              label="Login / register"
              result="exempt from CSRF"
              tone="info"
            />
            <MatrixRow
              label="GET /auth/csrf"
              result="200 · sets cookie"
              tone="success"
            />
            <MatrixRow
              label="Safe methods"
              result="GET/HEAD/OPTIONS ignored"
              tone="neutral"
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Live check results"
          description="Real POST /auth/refresh requests through the shared Axios client."
          actions={
            results.length > 0 ? (
              <Badge tone={summary.passed === summary.total ? 'success' : 'warning'}>
                {summary.passed}/{summary.total} matched
              </Badge>
            ) : null
          }
        />
        <CardBody>
          {results.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title={running ? 'Running checks…' : 'No checks run yet'}
              description="Run the CSRF checks to compare missing, invalid and valid header behavior against the real backend."
              action={
                <Button
                  size="sm"
                  onClick={() => void runChecks()}
                  loading={running}
                  leftIcon={<Play className="h-3.5 w-3.5" />}
                >
                  Run CSRF checks
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2.5">
              {results.map((result) => (
                <li
                  key={result.id}
                  className="surface-muted flex flex-wrap items-center gap-2 p-3 text-xs"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/70 dark:bg-white/5">
                    {result.passed ? (
                      <ShieldCheck className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <ShieldX className="h-4 w-4 text-rose-500" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-700 dark:text-slate-200">
                      {result.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {result.detail}
                    </p>
                  </div>
                  <Badge tone="neutral">{result.expected}</Badge>
                  <HttpStatusPill status={result.status} />
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="How the client applies the header" />
        <CardBody className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          <div className="flex items-start gap-2">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
            <p>
              The Axios request interceptor adds the CSRF header only to
              non-safe methods under <span className="mono">/auth/*</span> that
              are not in the exemption list. It never adds the header to reads.
            </p>
          </div>
          <p>
            If the token has not been fetched yet, the auth service calls{' '}
            <span className="mono">GET /auth/csrf</span> first. The response body
            token is masked by Spring, while the cookie holds the raw value the
            browser will submit.
          </p>
        </CardBody>
      </Card>
    </div>
  )
}

const Row = ({
  label,
  value,
  mono = false,
}: {
  label: string
  value: string
  mono?: boolean
}) => (
  <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 pb-1.5 last:border-0 last:pb-0 dark:border-white/8">
    <span className="text-slate-500 dark:text-slate-400">{label}</span>
    <span
      className={`max-w-[60%] truncate text-right text-slate-800 dark:text-slate-200 ${mono ? 'mono text-[11px]' : 'font-medium'}`}
    >
      {value}
    </span>
  </div>
)

const MatrixRow = ({
  label,
  result,
  tone,
}: {
  label: string
  result: string
  tone: 'success' | 'danger' | 'info' | 'neutral'
}) => (
  <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 pb-1.5 last:border-0 last:pb-0 dark:border-white/8">
    <span>{label}</span>
    <Badge tone={tone}>{result}</Badge>
  </div>
)
