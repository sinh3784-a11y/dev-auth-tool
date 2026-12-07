import { invalidEmailLink } from '../utils/emailAuth'
import { useRecoveryLink } from '../hooks/useRecoveryLink'
import { ExternalLink, MailCheck } from 'lucide-react'
import { VerifyEmailForm } from '../components/forms/VerifyEmailForm'
import { Alert } from '../components/ui/Alert'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { env } from '../config/env'

export const VerifyEmailPage = () => {
  const { token, email, invalidToken, key } = useRecoveryLink()
  const mailpitUi = `${env.mailpitUrl}/`

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Authentication"
        title="Email verification"
        description="Consume a real EmailVerificationToken. Tokens are 43 URL-safe characters, single-use, expiring, and revoked when reissued."
      />

      {invalidToken && <Alert tone="error">{invalidEmailLink}</Alert>}

      {token ? (
        <Alert tone="info" title="Token detected in the URL">
          A verification token was found in <span className="mono">?token=</span>.
          The form below verifies it against the backend automatically.
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader
            title="Verify or resend"
            description="POST /auth/verify-email and POST /auth/resend-verification both require a CSRF header in the running backend configuration."
          />
          <CardBody>
            <VerifyEmailForm
              key={key}
              initialToken={token}
              initialEmail={email}
              autoVerify={Boolean(token)}
            />
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Test scenarios" />
            <CardBody className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <p>
                <span className="font-semibold">Invalid token</span> →{' '}
                <span className="mono">400</span> with a generic message.
              </p>
              <p>
                <span className="font-semibold">Expired token</span> →{' '}
                <span className="mono">400</span>; expiration defaults to 24h.
              </p>
              <p>
                <span className="font-semibold">Previously used token</span> →{' '}
                <span className="mono">400</span>; tokens are single-use.
              </p>
              <p>
                <span className="font-semibold">Resend during cooldown</span> →{' '}
                <span className="mono">200</span> with the same neutral message.
              </p>
            </CardBody>
          </Card>

          {env.mailpitUrl && <Card>
            <CardHeader title="Local email inbox" />
            <CardBody className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-start gap-2">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
                <p>
                  The dev profile sends verification and reset mail through
                  Mailpit. The test suite can read real tokens from it.
                </p>
              </div>
              <a
                href={mailpitUi}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-violet-600 hover:underline dark:text-violet-400"
              >
                Open Mailpit <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </CardBody>
          </Card>}
        </div>
      </div>
    </div>
  )
}
