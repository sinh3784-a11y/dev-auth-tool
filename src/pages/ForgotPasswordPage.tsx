import { Link } from 'react-router-dom'
import { ExternalLink, KeyRound } from 'lucide-react'
import { ForgotPasswordForm } from '../components/forms/ForgotPasswordForm'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { env } from '../config/env'

export const ForgotPasswordPage = () => (
  <div className="space-y-6">
    <PageHeader
      eyebrow="Password recovery"
      title="Forgot password"
      description="Requests a real password reset token. The backend deliberately returns the same neutral response whether or not the account exists."
    />

    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card>
        <CardHeader
          title="Request a reset link"
          description="POST /auth/forgot-password · CSRF header required · dev profile only."
        />
        <CardBody>
          <ForgotPasswordForm />
          <div className="mt-4 border-t border-slate-200/80 pt-4 text-xs text-slate-500 dark:border-white/8 dark:text-slate-400">
            Already have a token?{' '}
            <Link
              to="/reset-password"
              className="font-semibold text-violet-600 underline underline-offset-2 dark:text-violet-400"
            >
              Open the reset form
            </Link>
            .
          </div>
        </CardBody>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Backend behavior" />
          <CardBody className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-start gap-2">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
              <p>
                Tokens are hashed at rest, expire after 15 minutes by default,
                and have a 60-second resend cooldown.
              </p>
            </div>
            <p>
              Requesting a new token revokes previous unused reset tokens for
              that account.
            </p>
            <p>
              Reset requests for unknown or disabled accounts still return{' '}
              <span className="mono">200</span>.
            </p>
          </CardBody>
        </Card>

        {env.mailpitUrl && <Card>
          <CardHeader title="Read the email" />
          <CardBody className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
            <p>
              In local development the email is delivered to Mailpit. Open the
              inbox and copy the <span className="mono">?token=</span> value, or
              use the interactive test suite which can read it directly.
            </p>
            <a
              href={`${env.mailpitUrl}/`}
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
