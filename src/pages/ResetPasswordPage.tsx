import { invalidEmailLink } from '../utils/emailAuth'
import { useRecoveryLink } from '../hooks/useRecoveryLink'
import { AlertTriangle, RefreshCw, ShieldCheck } from 'lucide-react'
import { ResetPasswordForm } from '../components/forms/ResetPasswordForm'
import { Alert } from '../components/ui/Alert'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'

export const ResetPasswordPage = () => {
  const { token, invalidToken, key } = useRecoveryLink()

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Password recovery"
        title="Reset password"
        description="Consume a real PasswordResetToken. A successful reset revokes every refresh session for the account."
      />

      {invalidToken && <Alert tone="error">{invalidEmailLink}</Alert>}

      {token ? (
        <Alert tone="info" title="Reset token detected in the URL">
          The reset token was read from <span className="mono">?token=</span>.
        </Alert>
      ) : !invalidToken ? (
        <Alert tone="warning" title="No token in the URL">
          Paste the 43-character token from the reset email, or open the link
          directly from your inbox.
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader
            title="Choose a new password"
            description="POST /auth/reset-password · CSRF header required."
          />
          <CardBody>
            <ResetPasswordForm key={key} initialToken={token} />
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Backend validation" />
            <CardBody className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <p>Token must match <span className="mono">[A-Za-z0-9_-]{'{43}'}</span>.</p>
              <p>New password must be 8–72 characters and match confirmation.</p>
              <p>
                Invalid, expired, revoked or reused tokens return{' '}
                <span className="mono">400</span> with a generic message.
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Session impact" />
            <CardBody className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-start gap-2">
                <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <p>
                  The reset transaction revokes all active refresh tokens for the
                  user and invalidates previously issued access tokens.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <p>
                  After reset, use the new password to sign in. Never reuse a
                  reset token.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <p>
                  Resetting a password is state-changing. The test suite requires
                  explicit confirmation and only targets dedicated test accounts.
                </p>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  )
}
