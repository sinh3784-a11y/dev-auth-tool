import { Link } from 'react-router-dom'
import { LogIn, ShieldCheck, TimerReset } from 'lucide-react'
import { LoginForm } from '../components/forms/LoginForm'
import { Alert } from '../components/ui/Alert'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { useAuth } from '../hooks/useAuth'

export const LoginPage = () => {
  const { isAuthenticated, user } = useAuth()

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Authentication"
        title="Login"
        description="Authenticate against the real backend. The access JWT is kept in memory and the refresh token is written only to an HttpOnly cookie."
      />

      {isAuthenticated ? (
        <Alert tone="success" title={`Signed in as ${user?.email ?? 'a user'}`}>
          A successful login replaces the current refresh session in this
          browser. Visit{' '}
          <Link to="/profile" className="font-semibold underline underline-offset-2">
            current user
          </Link>{' '}
          or{' '}
          <Link to="/session" className="font-semibold underline underline-offset-2">
            session &amp; tokens
          </Link>
          .
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader
            title="Sign in"
            description="POST /auth/login is CSRF-exempt in the backend configuration. Login itself does not require a CSRF header."
          />
          <CardBody>
            <LoginForm />
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="What happens on success" />
            <CardBody className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-start gap-2">
                <LogIn className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
                <p>
                  The backend returns an access token, token type, lifetime and
                  UserResponse. The frontend stores the access token in a
                  module-scoped in-memory store.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <p>
                  The refresh token arrives as{' '}
                  <span className="mono">Set-Cookie: refresh_token</span> with
                  HttpOnly, SameSite=Strict and a path scoped to{' '}
                  <span className="mono">/api/v1/auth</span>. JavaScript cannot
                  read it.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <TimerReset className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <p>
                  Expiration is decoded from the JWT{' '}
                  <span className="mono">exp</span> claim and shown as a live
                  countdown. A single-flight refresh runs before expiry.
                </p>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Testing hints" />
            <CardBody className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <p>
                Invalid credentials: <span className="font-semibold">401</span>{' '}
                with a generic message.
              </p>
              <p>
                Unverified account: <span className="font-semibold">403</span>{' '}
                when verification is required.
              </p>
              <p>
                Disabled account: <span className="font-semibold">401</span> (the
                backend treats disabled and invalid credentials the same).
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  )
}
