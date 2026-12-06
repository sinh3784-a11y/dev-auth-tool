import { useState } from 'react'
import { ShieldCheck, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { useAuth } from '../hooks/useAuth'

export const AdminOnlyPage = () => {
  const { user, logoutAll, refreshSession, fetchCurrentUser } = useAuth()
  const [busy, setBusy] = useState<string | null>(null)

  const run = async (name: string, task: () => Promise<unknown>) => {
    setBusy(name)
    try {
      await task()
      toast.success(`${name} completed`)
    } catch (error) {
      toast.error(`${name} failed`, {
        description: error instanceof Error ? error.message : 'Unknown error',
      })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Role-based route"
        title="Admin-only route"
        description="This route is guarded by RoleRoute with allowed roles ['ADMIN']. The backend enforces the same role boundary independently."
      />

      <Alert tone="success" title="Frontend role guard passed">
        Signed in as {user?.email} with role {user?.role}. ADMIN is the only role
        allowed on this route in the frontend guard.
      </Alert>

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader
            title="Session controls"
            description="These calls still pass through real backend authorization."
          />
          <CardBody className="space-y-3">
            <Button
              variant="outline"
              className="w-full justify-start"
              loading={busy === 'Fetch current user'}
              onClick={() =>
                void run('Fetch current user', () => fetchCurrentUser())
              }
              leftIcon={<Users className="h-4 w-4" />}
            >
              Fetch GET /users/me
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start"
              loading={busy === 'Rotate refresh token'}
              onClick={() =>
                void run('Rotate refresh token', () => refreshSession())
              }
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              Rotate refresh session
            </Button>
            <Button
              variant="danger"
              className="w-full justify-start"
              loading={busy === 'Logout all sessions'}
              onClick={() =>
                void run('Logout all sessions', () => logoutAll())
              }
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              POST /auth/logout-all
            </Button>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Why this route exists" />
          <CardBody className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <p>
              RoleRoute is intentionally small: it checks the authenticated
              UserResponse role before rendering nested routes. It is not a
              security boundary.
            </p>
            <p>
              The authorization lab proves the backend response codes for
              anonymous, CUSTOMER/STAFF and ADMIN callers. Never fabricate an
              admin token; use real credentials.
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
