import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Globe,
  KeyRound,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert } from '../components/ui/Alert'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { HttpStatusPill } from '../components/ui/StatusPill'
import { rawClient } from '../api/axios'
import { useAuth } from '../hooks/useAuth'
import { decodeJwt } from '../utils/jwt'
import { tokenStore } from '../utils/tokenStore'

interface CheckResult {
  id: string
  label: string
  identity: string
  expected: string
  status: number | null
  skipped?: boolean
  passed: boolean
  detail: string
}

const probe = (
  url: string,
  token?: string,
): Promise<{ status: number }> =>
  rawClient
    .request({
      url,
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      validateStatus: () => true,
    })
    .then((response) => ({ status: response.status }))

export const AuthorizationPage = () => {
  const { isAuthenticated, user } = useAuth()
  const [results, setResults] = useState<CheckResult[]>([])
  const [running, setRunning] = useState(false)

  const accessToken = tokenStore.getAccessToken()
  const tokenRole = decodeJwt(accessToken)?.role
  const role = user?.role ?? tokenRole ?? 'anonymous'

  const summary = useMemo(() => {
    const executed = results.filter((result) => !result.skipped)
    return {
      passed: executed.filter((result) => result.passed).length,
      total: executed.length,
      skipped: results.filter((result) => result.skipped).length,
    }
  }, [results])

  const runChecks = useCallback(async () => {
    setRunning(true)
    const token = tokenStore.getAccessToken()
    const currentRole = decodeJwt(token)?.role
    const collected: CheckResult[] = []

    try {
      const publicMovies = await probe('/movies')
      collected.push({
        id: 'AUTHZ-PUB',
        label: 'Public catalog',
        identity: 'anonymous',
        expected: 'HTTP 200',
        status: publicMovies.status,
        passed: publicMovies.status === 200,
        detail:
          publicMovies.status === 200
            ? 'Anonymous access is permitted'
            : `Expected HTTP 200, received ${publicMovies.status}`,
      })

      const anonymousMe = await probe('/users/me')
      collected.push({
        id: 'AUTHZ-ANON',
        label: 'Current user without token',
        identity: 'anonymous',
        expected: 'HTTP 401',
        status: anonymousMe.status,
        passed: anonymousMe.status === 401,
        detail:
          anonymousMe.status === 401
            ? 'Authentication entry point rejected the request'
            : `Expected HTTP 401, received ${anonymousMe.status}`,
      })

      const invalidMe = await probe('/users/me', 'invalid.token.value')
      collected.push({
        id: 'AUTHZ-INVALID',
        label: 'Current user with invalid token',
        identity: 'invalid bearer',
        expected: 'HTTP 401',
        status: invalidMe.status,
        passed: invalidMe.status === 401,
        detail:
          invalidMe.status === 401
            ? 'Invalid bearer token rejected'
            : `Expected HTTP 401, received ${invalidMe.status}`,
      })

      if (token) {
        const authenticatedMe = await probe('/users/me', token)
        collected.push({
          id: 'AUTHZ-ME',
          label: 'Current user with session token',
          identity: currentRole ?? 'authenticated',
          expected: 'HTTP 200',
          status: authenticatedMe.status,
          passed: authenticatedMe.status === 200,
          detail:
            authenticatedMe.status === 200
              ? `Authenticated request accepted as ${currentRole ?? 'user'}`
              : `Expected HTTP 200, received ${authenticatedMe.status}`,
        })

        const adminProbe = await probe('/users', token)
        const adminExpected =
          currentRole === 'ADMIN'
            ? 'HTTP 200'
            : 'HTTP 403'
        const adminPassed =
          currentRole === 'ADMIN'
            ? adminProbe.status === 200
            : adminProbe.status === 403
        collected.push({
          id: 'AUTHZ-ROLE',
          label: 'ADMIN-only /users/** probe',
          identity: currentRole ?? 'authenticated',
          expected: adminExpected,
          status: adminProbe.status,
          passed: adminPassed,
          detail: adminPassed
            ? currentRole === 'ADMIN'
              ? 'The admin user list request succeeded'
              : 'Non-admin was denied by hasRole("ADMIN")'
            : `Expected ${adminExpected}, received ${adminProbe.status}`,
        })
      } else {
        collected.push({
          id: 'AUTHZ-ME',
          label: 'Current user with session token',
          identity: 'authenticated',
          expected: 'HTTP 200',
          status: null,
          skipped: true,
          passed: false,
          detail: 'Skipped: sign in to test an authenticated request.',
        })
        collected.push({
          id: 'AUTHZ-ROLE',
          label: 'ADMIN-only /users/** probe',
          identity: 'authenticated',
          expected: 'HTTP 403 for non-admin',
          status: null,
          skipped: true,
          passed: false,
          detail:
            'Skipped: sign in as CUSTOMER or STAFF to demonstrate denial.',
        })
      }

      const anonymousProbe = await probe('/users')
      collected.push({
        id: 'AUTHZ-ROLE-ANON',
        label: 'ADMIN-only probe without token',
        identity: 'anonymous',
        expected: 'HTTP 401',
        status: anonymousProbe.status,
        passed: anonymousProbe.status === 401,
        detail:
          anonymousProbe.status === 401
            ? 'Authentication is required before role evaluation'
            : `Expected HTTP 401, received ${anonymousProbe.status}`,
      })

      setResults(collected)
      const executed = collected.filter((result) => !result.skipped)
      toast.success(
        `${executed.filter((result) => result.passed).length}/${executed.length} authorization checks matched`,
      )
    } finally {
      setRunning(false)
    }
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Security lab"
        title="Authorization boundaries"
        description="Compare anonymous, authenticated and role-gated behavior against the real Spring Security configuration."
        actions={
          <Button
            size="sm"
            onClick={() => void runChecks()}
            loading={running}
            leftIcon={<Play className="h-3.5 w-3.5" />}
          >
            Run authorization checks
          </Button>
        }
      />
      <Alert tone="info">
        Use a separate browser profile for each disposable CUSTOMER, STAFF, or ADMIN identity.
        The checks use the current profile's access token for signed-in requests and omit it for anonymous requests.
      </Alert>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="surface flex items-center gap-3 p-4">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-300">
            <UserRound className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Current identity
            </p>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {isAuthenticated ? user?.email ?? 'authenticated' : 'anonymous'}
            </p>
          </div>
        </div>
        <div className="surface flex items-center gap-3 p-4">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-300">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Role
            </p>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {role}
            </p>
          </div>
        </div>
        <div className="surface flex items-center gap-3 p-4">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Checks matched
            </p>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {summary.total === 0
                ? '—'
                : `${summary.passed}/${summary.total}${summary.skipped ? ` · ${summary.skipped} skipped` : ''}`}
            </p>
          </div>
        </div>
      </div>

      {!isAuthenticated ? (
        <Alert tone="info" title="Anonymous checks only">
          Sign in to test the authenticated and role-gated rows.{' '}
          <Link
            to="/login"
            className="font-semibold underline underline-offset-2"
          >
            Open login
          </Link>
          .
        </Alert>
      ) : null}

      <Card>
        <CardHeader
          title="Live check results"
          description="Each row is a real request. Skipped checks explain why they cannot be performed safely."
          actions={
            results.length > 0 ? (
              <Badge
                tone={summary.passed === summary.total ? 'success' : 'warning'}
              >
                {summary.passed}/{summary.total} matched
              </Badge>
            ) : null
          }
        />
        <CardBody>
          {results.length === 0 ? (
            <EmptyState
              icon={ShieldAlert}
              title={running ? 'Running checks…' : 'No checks run yet'}
              description="Run the live checks to see how Spring Security answers anonymous, invalid and role-scoped requests."
              action={
                <Button
                  size="sm"
                  onClick={() => void runChecks()}
                  loading={running}
                  leftIcon={<Play className="h-3.5 w-3.5" />}
                >
                  Run checks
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
                    {result.skipped ? (
                      <Lock className="h-4 w-4 text-amber-500" />
                    ) : result.passed ? (
                      <ShieldCheck className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 text-rose-500" />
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
                  <Badge tone="neutral">{result.identity}</Badge>
                  <Badge tone="neutral">{result.expected}</Badge>
                  {result.skipped ? (
                    <Badge tone="warning">Skipped</Badge>
                  ) : (
                    <HttpStatusPill status={result.status} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Endpoint role matrix"
          description="Derived from SecurityConfig and controller annotations in the backend."
        />
        <CardBody className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-400 dark:border-white/10 dark:text-slate-500">
                <th className="py-2 pr-3 font-semibold">Endpoint</th>
                <th className="px-3 py-2 font-semibold">Anonymous</th>
                <th className="px-3 py-2 font-semibold">CUSTOMER</th>
                <th className="px-3 py-2 font-semibold">STAFF</th>
                <th className="px-3 py-2 font-semibold">ADMIN</th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-400">
              <MatrixRow
                endpoint="GET /movies"
                values={['200', '200', '200', '200']}
                tones={['success', 'success', 'success', 'success']}
              />
              <MatrixRow
                endpoint="GET /users/me"
                values={['401', '200', '200', '200']}
                tones={['danger', 'success', 'success', 'success']}
              />
              <MatrixRow
                endpoint="/users/** (management)"
                values={['401', '403', '403', 'authorized']}
                tones={['danger', 'danger', 'danger', 'success']}
              />
              <MatrixRow
                endpoint="POST /auth/refresh"
                values={['401', '200', '200', '200']}
                tones={['danger', 'success', 'success', 'success']}
              />
            </tbody>
          </table>
          <div className="mt-3 flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>
              STAFF is a real backend role but does not inherit ADMIN
              permissions. The UI does not fabricate STAFF or ADMIN tokens; use
              real credentials to verify those columns.
            </p>
          </div>
        </CardBody>
      </Card>
    </div>
  )
}

const MatrixRow = ({
  endpoint,
  values,
  tones,
}: {
  endpoint: string
  values: string[]
  tones: Array<'success' | 'danger' | 'neutral'>
}) => (
  <tr className="border-b border-slate-200/70 last:border-0 dark:border-white/8">
    <td className="mono py-2 pr-3 text-[11px] text-slate-700 dark:text-slate-200">
      {endpoint}
    </td>
    {values.map((value, index) => (
      <td key={`${endpoint}-${value}-${index}`} className="px-3 py-2">
        <Badge tone={tones[index]}>{value}</Badge>
      </td>
    ))}
  </tr>
)
