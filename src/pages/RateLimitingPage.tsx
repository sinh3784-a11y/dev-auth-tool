import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, CardBody, CardHeader, HttpStatusPill, Modal, PageHeader } from '../components/ui'
import { unsafeTestsAllowed } from '../config/env'
import { useAuth } from '../hooks/useAuth'
import { parseApiError } from '../utils/errors'
import { useApiLogs } from '../hooks/useApiLogs'
import { useCountdown } from '../hooks/useCountdown'
import { retryAfterDeadline } from '../services/rateCooldown'
import { formatDateTime } from '../utils/format'

const policies = [
  ['Login', '30 / minute', '5 / 15 minutes'],
  ['Register', '5 / hour', '—'],
  ['Forgot password', '10 / 15 minutes', '3 / 15 minutes'],
  ['Reset password', '10 / 15 minutes', '—'],
  ['Resend verification', '10 / 15 minutes', '3 / 15 minutes'],
  ['Verify email', '20 / 15 minutes', '—'],
  ['Refresh', '60 / minute', '—'],
]

let sampleUsed = false

export const RateLimitingPage = () => {
  const { logs } = useApiLogs()
  const { hasRefreshSession, refreshSession } = useAuth()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sampleError, setSampleError] = useState('')
  const sampleRefresh = async () => {
    if (sampleUsed || !hasRefreshSession || !unsafeTestsAllowed()) return
    sampleUsed = true
    setConfirm(false)
    setBusy(true)
    try {
      await refreshSession()
    } catch (error) {
      setSampleError(parseApiError(error).message)
    } finally {
      setBusy(false)
    }
  }
  const observed = logs.filter((entry) => entry.status === 429 || entry.status === 503)
  return (
    <div className="space-y-5">
      <PageHeader title="Rate Limiting Lab" description="Inspect rate-limit responses observed during normal authentication flows." />
      <Alert tone="info">
        HTTP 429 means the request exceeded a quota. The client honors Retry-After when supplied.
        Rate-limited authentication endpoints can fail closed with HTTP 503 when Redis is unavailable.
        A generic HTTP 200 from recovery or resend may also mean an account quota suppressed email delivery.
      </Alert>
      <Card>
        <CardHeader title="Development policy" description="Source defaults from application-dev.properties. Deployment overrides can change these values." />
        <CardBody className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm [&_td]:p-2 [&_th]:p-2">
            <thead><tr><th scope="col">Endpoint</th><th scope="col">Per IP</th><th scope="col">Per account</th></tr></thead>
            <tbody>{policies.map(([label, ip, account]) => <tr key={label}><td>{label}</td><td>{ip}</td><td>{account}</td></tr>)}</tbody>
          </table>
        </CardBody>
      </Card>
      {unsafeTestsAllowed() && <Card>
        <CardHeader title="Sample a refresh request" description="One manual refresh per tab load. Use a disposable session." />
        <CardBody className="space-y-2">
          <Button variant="outline" disabled={sampleUsed || !hasRefreshSession} loading={busy}
            onClick={() => setConfirm(true)}>Sample refresh</Button>
          {sampleError && <Alert tone="error">{sampleError}</Alert>}
        </CardBody>
      </Card>}
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Sample one refresh request"
        description="This request rotates the refresh cookie if allowed. Continue only with a disposable account."
        footer={<><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button>
          <Button onClick={() => void sampleRefresh()}>Run once</Button></>} />
      <Card>
        <CardHeader title="Observed responses" />
        <CardBody className="space-y-2 text-sm">
          {observed.length === 0 && <p>No HTTP 429 or 503 responses observed in this tab.</p>}
          {observed.map((entry) => <RateEvent key={entry.id} entry={entry} />)}
          <Link to="/api-logs" className="underline">Open API Inspector</Link>
        </CardBody>
      </Card>
    </div>
  )
}

const RateEvent = ({ entry }: { entry: ReturnType<typeof useApiLogs>['logs'][number] }) => {
  const deadline = retryAfterDeadline(entry.responseHeaders['retry-after'], Date.parse(entry.timestamp))
  const countdown = useCountdown(deadline)
  return <div className="surface-muted flex flex-wrap items-center gap-3 p-2">
    <HttpStatusPill status={entry.status} />
    <span>{entry.method} {entry.url}</span>
    <time dateTime={entry.timestamp}>{formatDateTime(entry.timestamp)}</time>
    {deadline !== null && <span>{countdown.expired ? 'Cooldown ended' : `Retry in ${countdown.formatted}`}</span>}
  </div>
}
