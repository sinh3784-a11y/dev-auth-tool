import { useState } from 'react'
import { env } from '../config/env'
import { useRateCooldown } from '../hooks/useRateCooldown'
import { Link } from 'react-router-dom'
import {
  Clock,
  Fingerprint,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Timer,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert } from '../components/ui/Alert'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { Modal } from '../components/ui/Modal'
import { useApiLogs } from '../hooks/useApiLogs'
import { JsonViewer } from '../components/ui/JsonViewer'
import { PageHeader } from '../components/ui/PageHeader'
import { useAuth } from '../hooks/useAuth'
import { useCountdown } from '../hooks/useCountdown'
import { formatDateTime } from '../utils/format'
import { decodeJwt } from '../utils/jwt'
import { tokenStore } from '../utils/tokenStore'

export const SessionPage = () => {
  const {
    status,
    restorationStatus,
    user,
    expiresAt,
    tokenFingerprint,
    hasRefreshSession,
    refreshSession,
    fetchCurrentUser,
    logout,
    logoutAll,
  } = useAuth()
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false)
  const { logs } = useApiLogs()
  const refreshHistory = logs.filter((entry) => entry.url === `${env.apiUrl}/auth/refresh`).slice(0, 10)
  const countdown = useCountdown(expiresAt)
  const refreshCooldown = useRateCooldown('/auth/refresh')
  const [busy, setBusy] = useState<string | null>(null)

  const accessToken = tokenStore.getAccessToken()
  const claims = decodeJwt(accessToken)
  const claimView = claims
    ? {
        sub: claims.sub,
        role: claims.role,
        token_type: claims.token_type,
        token_version: claims.token_version,
        issuer: claims.iss,
        audience: claims.aud,
        issuedAt: claims.iat
          ? new Date(claims.iat * 1000).toISOString()
          : undefined,
        expiresAt: claims.exp
          ? new Date(claims.exp * 1000).toISOString()
          : undefined,
        jti: claims.jti ? `${claims.jti.slice(0, 8)}…` : undefined,
      }
    : null

  const run = async (label: string, task: () => Promise<unknown>) => {
    setBusy(label)
    try {
      await task()
      toast.success(`${label} succeeded`)
    } catch (error) {
      toast.error(`${label} failed`, {
        description: error instanceof Error ? error.message : 'Unknown error',
      })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Authentication"
        title="Session & tokens"
        description="Live view of the in-memory access token and the HttpOnly refresh session. Raw tokens are never rendered or logged."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void run('Fetch current user', () => fetchCurrentUser())}
              loading={busy === 'Fetch current user'}
              leftIcon={<UserRound className="h-3.5 w-3.5" />}
            >
              GET /users/me
            </Button>
            <Button
              size="sm"
              onClick={() => void run('Rotate refresh session', () => refreshSession())}
              loading={busy === 'Rotate refresh session'}
              disabled={!hasRefreshSession || refreshCooldown > 0}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              {refreshCooldown > 0 ? `Try again in ${refreshCooldown}s` : 'Rotate refresh'}
            </Button>
          </div>
        }
      />

      {status !== 'authenticated' ? (
        <Alert tone="warning" title="No active session">
          Sign in first to inspect access-token claims and exercise refresh
          rotation. {status === 'loading' ? 'Session restoration is still running.' : null}{' '}
          <Link
            to="/login"
            className="font-semibold underline underline-offset-2"
          >
            Open login
          </Link>
          .
        </Alert>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Access token"
              description="Stored in a module-scoped variable, never in localStorage or sessionStorage."
              actions={
                <Badge tone={countdown.expired ? 'danger' : 'success'}>
                  <Timer className="h-3 w-3" />
                  {countdown.expired ? 'Expired' : countdown.formatted}
                </Badge>
              }
            />
            <CardBody className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Detail
                  icon={Fingerprint}
                  label="JWT fingerprint"
                  value={tokenFingerprint}
                  mono
                />
                <Detail
                  icon={Clock}
                  label="Expires at"
                  value={formatDateTime(expiresAt)}
                />
                <Detail
                  icon={ShieldCheck}
                  label="Role claim"
                  value={claims?.role ?? user?.role ?? '—'}
                />
                <Detail
                  icon={Lock}
                  label="Refresh session"
                  value={hasRefreshSession ? 'Present' : 'Not present'}
                />
              </div>

              {claimView ? (
                <div>
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Decoded claims (jti truncated)
                  </p>
                  <JsonViewer value={claimView} maxHeight="16rem" />
                </div>
              ) : (
                <Alert tone="info">
                  No access token is loaded. Sign in to view decoded claims.
                </Alert>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Current user"
              description="UserResponse returned by the backend login/refresh response."
            />
            <CardBody className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
              {user ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Detail icon={UserRound} label="Name" value={user.name} />
                  <Detail icon={KeyRound} label="Email" value={user.email} />
                  <Detail icon={ShieldCheck} label="Role" value={user.role} />
                  <Detail
                    icon={Clock}
                    label="Member since"
                    value={formatDateTime(user.createdAt)}
                  />
                </div>
              ) : (
                <p>No user loaded.</p>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Session controls"
              description="These actions call the real auth endpoints."
            />
            <CardBody className="space-y-2.5">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => void run('Fetch current user', () => fetchCurrentUser())}
                loading={busy === 'Fetch current user'}
                leftIcon={<UserRound className="h-4 w-4" />}
              >
                Fetch GET /users/me
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => void run('Rotate refresh session', () => refreshSession())}
                loading={busy === 'Rotate refresh session'}
                disabled={!hasRefreshSession || refreshCooldown > 0}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                {refreshCooldown > 0 ? `Try again in ${refreshCooldown}s` : 'Rotate POST /auth/refresh'}
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => void run('Logout', logout)}
                loading={busy === 'Logout'}
                leftIcon={<LogOut className="h-4 w-4" />}
              >
                Logout current session
              </Button>
              <Button
                variant="danger"
                className="w-full justify-start"
                onClick={() => setConfirmLogoutAll(true)}
                loading={busy === 'Logout all sessions'}
                leftIcon={<LogOut className="h-4 w-4" />}
              >
                Logout all sessions
              </Button>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Refresh history" />
            <CardBody className="space-y-2 text-sm">
              {refreshHistory.length === 0 && <p>No refresh requests recorded.</p>}
              {refreshHistory.map((entry) => <p key={entry.id}>
                {formatDateTime(entry.timestamp)} · {entry.status ?? 'Network error'} · {entry.durationMs} ms
              </p>)}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Refresh cookie contract" />
            <CardBody className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              <Fact label="Name" value="refresh_token" />
              <Fact label="Flags" value="HttpOnly · SameSite=Strict" />
              <Fact label="Path" value="/api/v1/auth" />
              <Fact label="Secure" value="Configured on the backend" />
              <Fact label="Restoration on page load" value={restorationStatus} />
              <Fact label="Rotation" value="new token on every refresh" />
              <Fact label="Logout" value="revokes the token family" />
              <Fact label="Logout all" value="revokes every family" />
              <p className="pt-1">
                The raw refresh value is never exposed to JavaScript, so the UI
                reports only presence and behavior — never the token itself.
              </p>
            </CardBody>
          </Card>

          <Alert tone="info" title="Stateless access tokens">
            Logging out invalidates the refresh session immediately, but an
            already-issued access JWT remains valid until its{' '}
            <span className="mono">exp</span> claim. The test suite asserts this
            behavior explicitly. Password changes, role changes, account disabling, and logout-all also invalidate access credentials through the account token version or account status.
          </Alert>
        </div>
      </div>
      <Modal open={confirmLogoutAll} onClose={() => setConfirmLogoutAll(false)} title="Sign out from all devices"
        description="This revokes all refresh sessions and invalidates previous access credentials for this account."
        footer={<><Button variant="outline" onClick={() => setConfirmLogoutAll(false)}>Cancel</Button>
          <Button variant="danger" onClick={() => {
            setConfirmLogoutAll(false)
            void run('Logout all sessions', logoutAll)
          }}>Sign out everywhere</Button></>} />
    </div>
  )
}

const Detail = ({
  icon: Icon,
  label,
  value,
  mono = false,
}: {
  icon: typeof Fingerprint
  label: string
  value: string
  mono?: boolean
}) => (
  <div className="surface-muted p-3">
    <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </p>
    <p
      className={`mt-1 break-words text-sm text-slate-800 dark:text-slate-200 ${mono ? 'mono' : ''}`}
    >
      {value}
    </p>
  </div>
)

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 pb-1.5 last:border-0 last:pb-0 dark:border-white/8">
    <span className="text-slate-500 dark:text-slate-400">{label}</span>
    <span className="mono text-right text-[11px] text-slate-700 dark:text-slate-200">
      {value}
    </span>
  </div>
)
