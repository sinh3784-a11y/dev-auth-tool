import { useEffect, useState } from 'react'
import {
  BadgeCheck,
  CalendarClock,
  Fingerprint,
  IdCard,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { userApi } from '../api/user.api'
import { Input } from '../components/ui/Input'
import { FormField } from '../components/ui/Field'
import { parseApiError } from '../utils/errors'
import { toast } from 'sonner'
import { Alert } from '../components/ui/Alert'
import { Badge, type BadgeTone } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { useAuth } from '../hooks/useAuth'
import { formatDateTime } from '../utils/format'
import type { UserRole } from '../types/user.types'

const roleTone: Record<UserRole, BadgeTone> = {
  ADMIN: 'danger',
  STAFF: 'warning',
  CUSTOMER: 'info',
}

export const ProfilePage = () => {
  const { user, fetchCurrentUser, tokenFingerprint } = useAuth()
  const [name, setName] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    void fetchCurrentUser().catch((failure) => setError(parseApiError(failure).message))
  }, [fetchCurrentUser])

  const [refreshing, setRefreshing] = useState(false)

  const refreshProfile = async () => {
    setRefreshing(true)
    try {
      const current = await fetchCurrentUser()
      toast.success(`Profile refreshed for ${current.email}`)
    } catch (error) {
      toast.error('Could not fetch current user', {
        description: error instanceof Error ? error.message : 'Unknown error',
      })
    } finally {
      setRefreshing(false)
    }
  }

  if (!user) {
    return (
      <div className="space-y-6">
        <PageHeader title="My Profile" />
        <Alert tone="warning">
          No authenticated user is loaded. Sign in to call GET /users/me.
        </Alert>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account Management"
        title="My Profile"
        
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refreshProfile()}
            loading={refreshing}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Fetch current user
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <Card>
          <CardHeader
            title="Profile"
            description="Returned by UserResponse.from(user)"
            actions={
              <Badge tone={roleTone[user.role]}>
                <ShieldCheck className="h-3 w-3" />
                {user.role}
              </Badge>
            }
          />
          <CardBody className="space-y-4">
            <div className="flex items-center gap-4">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-500 text-lg font-bold text-white shadow-lg shadow-violet-900/25">
                {user.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold text-slate-900 dark:text-white">
                  {user.name}
                </p>
                <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                  {user.email}
                </p>
              </div>
            </div>

            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="surface-muted p-3">
                <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  <IdCard className="h-3.5 w-3.5" /> User ID
                </dt>
                <dd className="mono mt-1 text-sm text-slate-800 dark:text-slate-200">
                  {user.id}
                </dd>
              </div>
              <div className="surface-muted p-3">
                <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  <Mail className="h-3.5 w-3.5" /> Email
                </dt>
                <dd className="mt-1 truncate text-sm text-slate-800 dark:text-slate-200">
                  {user.email}
                </dd>
              </div>
              <div className="surface-muted p-3">
                <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5" /> Role
                </dt>
                <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                  {user.role}
                </dd>
              </div>
              <div className="surface-muted p-3">
                <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  <BadgeCheck className="h-3.5 w-3.5" /> Enabled
                </dt>
                <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                  {user.enabled ? 'Yes' : 'No'}
                </dd>
              </div>
              <div className="surface-muted p-3 sm:col-span-2">
                <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  <CalendarClock className="h-3.5 w-3.5" /> Created
                </dt>
                <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                  {formatDateTime(user.createdAt)}
                </dd>
              </div>
            </dl>
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Session identity" />
            <CardBody className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-start gap-2">
                <Fingerprint className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
                <div>
                  <p className="font-semibold text-slate-700 dark:text-slate-200">
                    Access token fingerprint
                  </p>
                  <p className="mono mt-1 break-all text-[11px]">{tokenFingerprint}</p>
                  <p className="mt-1">
                    Derived from the JWT <span className="mono">jti</span> claim.
                    The raw token is never displayed or logged.
                  </p>
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Edit name" />
            <CardBody>
              <form className="space-y-3" onSubmit={async (event) => {
                event.preventDefault()
                const trimmed = (name ?? user.name).trim()
                if (trimmed.length < 2 || trimmed.length > 100) {
                  setError('Enter a name between 2 and 100 characters.')
                  return
                }
                setError('')
                setSaving(true)
                try {
                  await userApi.updateMe(trimmed)
                  toast.success('Name saved')
                  await fetchCurrentUser()
                  setName(null)
                } catch (failure) {
                  setError(parseApiError(failure).message)
                } finally {
                  setSaving(false)
                }
              }}>
                <FormField label="Name" htmlFor="profile-name" error={error}>
                  <Input id="profile-name" autoComplete="name" required maxLength={100}
                    value={name ?? user.name} onChange={(event) => setName(event.target.value)} />
                </FormField>
                <Button type="submit" loading={saving} disabled={name === null}>Save name</Button>
              </form>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  )
}
