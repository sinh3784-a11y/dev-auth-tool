import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { Alert } from '../components/ui/Alert'
import { ButtonLink } from '../components/ui/Button'
import { Card, CardBody } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { useAuth } from '../hooks/useAuth'

export const UnauthorizedPage = () => {
  const { user } = useAuth()

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Authorization"
        title="Access denied"
        description="The requested route is guarded in the frontend by role. The backend remains the enforcement point."
      />
      <Card>
        <CardBody className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Your role does not permit this route
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Signed in as{' '}
                <span className="font-semibold">{user?.email ?? 'unknown'}</span>{' '}
                with role <span className="mono">{user?.role ?? 'unknown'}</span>.
              </p>
            </div>
          </div>
          <Alert tone="info">
            The backend grants <span className="mono">hasRole(&quot;ADMIN&quot;)</span>{' '}
            on management endpoints and{' '}
            <span className="mono">authenticated()</span> on{' '}
            <span className="mono">/users/me</span>. STAFF and CUSTOMER do not
            inherit ADMIN management permissions.
          </Alert>
          <div className="flex flex-wrap gap-2">
            <ButtonLink to="/authorization" variant="primary" size="sm">
              Open authorization lab
            </ButtonLink>
            <Link
              to="/"
              className="inline-flex h-8 items-center rounded-xl px-3 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Back to dashboard
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  )
}
