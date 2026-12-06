import { Link } from 'react-router-dom'
import { BadgeCheck, MailCheck, ShieldCheck } from 'lucide-react'
import { RegisterForm } from '../components/forms/RegisterForm'
import { Alert } from '../components/ui/Alert'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { env } from '../config/env'
import { useAuth } from '../hooks/useAuth'

export const RegisterPage = () => {
  const { isAuthenticated, user } = useAuth()

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Authentication"
        title="Registration"
        description="Exercise the real POST /api/v1/auth/register contract, including backend validation and duplicate-email handling."
      />

      {isAuthenticated ? (
        <Alert tone="info" title={`You are already signed in as ${user?.email ?? 'a user'}`}>
          Registering creates an additional backend account. The existing
          in-memory session is not replaced automatically.
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader
            title="Create an account"
            description="Fields map directly to RegisterRequest. Validation is mirrored client-side where the backend contract is known."
          />
          <CardBody>
            <RegisterForm />
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Backend contract" description="Discovered from source" />
            <CardBody className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-start gap-2">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <p>
                  <span className="mono font-semibold">POST /auth/register</span>{' '}
                  returns <span className="font-semibold">201</span> with a
                  UserResponse body.
                </p>
              </div>
              <p>
                Request: <span className="mono">name</span> (2–100),{' '}
                <span className="mono">email</span> (max 255),{' '}
                <span className="mono">password</span> (8–72).
              </p>
              <p>
                Duplicate email returns <span className="font-semibold">409</span>.
                Validation errors return <span className="font-semibold">400</span>{' '}
                as RFC 7807 problem details with an{' '}
                <span className="mono">errors</span> map.
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Email verification" />
            <CardBody className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
              {env.recoveryAvailable ? <>
              <div className="flex items-start gap-2">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
                <p>
                  When <span className="mono">app.auth.email-verification.required</span>{' '}
                  is enabled, registration triggers a verification email and
                  login returns <span className="font-semibold">403</span> until
                  the token is consumed.
                </p>
              </div>
              <p>
                Use the{' '}
                <Link
                  to="/verify-email"
                  className="font-semibold text-violet-600 underline underline-offset-2 dark:text-violet-400"
                >
                  verification lab
                </Link>{' '}
                to consume a real token.
              </p>
              </> : <p>Email verification is available with the development backend profile and is disabled in staging.</p>}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Credentials" />
            <CardBody className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
                <p>
                  Passwords are never logged. Access tokens are only ever held in
                  memory; refresh credentials stay in the backend&apos;s HttpOnly
                  cookie.
                </p>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  )
}
