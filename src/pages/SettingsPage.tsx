import { useState } from 'react'
import {
  CheckCircle2,
  Database,
  ExternalLink,
  Info,
  Moon,
  Server,
  ShieldCheck,
  Sun,
  TestTube2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert } from '../components/ui/Alert'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { FormField } from '../components/ui/Field'
import { Input } from '../components/ui/Input'
import { PageHeader } from '../components/ui/PageHeader'
import { PasswordInput } from '../components/ui/PasswordInput'
import { env, isApiCrossOrigin, unsafeTestsAllowed } from '../config/env'
import { useTheme } from '../hooks/useTheme'
import { mailpitService } from '../services/mailpit.service'
import {
  getTestAccounts,
  setTestAccounts,
  type TestAccounts,
} from '../stores/testAccountStore'

export const SettingsPage = () => {
  const { theme, setTheme } = useTheme()
  const [accounts, setAccountsState] = useState<TestAccounts>(getTestAccounts)
  const [mailpitStatus, setMailpitStatus] = useState<
    'unknown' | 'checking' | 'online' | 'offline'
  >('unknown')

  const update = (key: keyof TestAccounts, value: string) => {
    const next = { ...accounts, [key]: value }
    setAccountsState(next)
    setTestAccounts({ [key]: value })
  }

  const checkMailpit = async () => {
    setMailpitStatus('checking')
    const online = await mailpitService.isAvailable()
    setMailpitStatus(online ? 'online' : 'offline')
    if (online) {
      toast.success('Mailpit is reachable')
    } else {
      toast.error('Mailpit is not reachable')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Developer"
        title="Settings"
        description="Environment visibility, theme preference and in-memory test account configuration. Secrets are not persisted."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Environment"
            description="Compile-time configuration exposed to the browser"
            actions={
              <Badge tone={env.isProduction ? 'danger' : 'brand'}>
                {env.appEnv.toUpperCase()}
              </Badge>
            }
          />
          <CardBody className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
            <Row label="App name" value={env.appName} />
            <Row label="API base URL" value={env.apiUrl} mono />
            {env.mailpitUrl && <Row label="Mailpit URL" value={env.mailpitUrl} mono />}
            <Row
              label="Unsafe tests"
              value={unsafeTestsAllowed() ? 'Allowed locally' : 'Disabled'}
            />
            <Row
              label="Backend profile"
              value="Not exposed by the backend health endpoint"
            />
            {isApiCrossOrigin() ? (
              <Alert tone="warning" title="Cross-origin API base URL">
                The backend currently sets CORS{' '}
                <span className="mono">allowCredentials(false)</span>. Cookie
                refresh/CSRF flows will fail without a same-origin proxy.
                Use <span className="mono">VITE_API_BASE_URL=/api/v1</span> for local
                development.
              </Alert>
            ) : (
              <Alert tone="success" title="Same-origin API requests">
                The browser uses a same-origin API path. Hosted builds require a reverse proxy for this path.
              </Alert>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Appearance" description="Theme preference is stored locally" />
          <CardBody className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-white/10">
              <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                {theme === 'dark' ? (
                  <Moon className="h-4 w-4 text-violet-500" />
                ) : (
                  <Sun className="h-4 w-4 text-amber-500" />
                )}
                <span className="font-medium">
                  {theme === 'dark' ? 'Dark mode' : 'Light mode'}
                </span>
              </div>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant={theme === 'dark' ? 'primary' : 'outline'}
                  onClick={() => setTheme('dark')}
                >
                  Dark
                </Button>
                <Button
                  size="sm"
                  variant={theme === 'light' ? 'primary' : 'outline'}
                  onClick={() => setTheme('light')}
                >
                  Light
                </Button>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                <p>Tokens are never written to localStorage or sessionStorage.</p>
              </div>
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-violet-500" />
                <p>
                  Only the theme and non-sensitive test result summaries are
                  persisted.
                </p>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Dedicated test accounts"
            description="Used by the interactive test suite. Password fields remain in memory only; they are cleared on reload."
            actions={
              <Badge tone={env.isProduction ? 'danger' : 'warning'}>
                <TestTube2 className="h-3 w-3" />
                Local testing only
              </Badge>
            }
          />
          <CardBody className="space-y-4">
            <Alert tone="info" title="Never use real user accounts">
              Registration creates a new account. Password reset tests change the
              generated account password. Admin tests require real ADMIN
              credentials supplied here and are never fabricated.
            </Alert>

            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Test account display name" htmlFor="test-name">
                <Input
                  id="test-name"
                  value={accounts.accountName}
                  onChange={(event) => update('accountName', event.target.value)}
                />
              </FormField>
              <FormField
                label="Test account email"
                htmlFor="test-email"
                hint="Use a dedicated mailbox reachable by Mailpit."
              >
                <Input
                  id="test-email"
                  type="email"
                  value={accounts.email}
                  onChange={(event) => update('email', event.target.value)}
                />
              </FormField>
              <FormField
                label="Test account password"
                htmlFor="test-password"
                hint="8–72 characters, held in memory only."
              >
                <PasswordInput
                  id="test-password"
                  value={accounts.password}
                  onChange={(event) => update('password', event.target.value)}
                />
              </FormField>
              <FormField
                label="Admin email (optional)"
                htmlFor="admin-email"
                hint="Required only for ADMIN role tests."
              >
                <Input
                  id="admin-email"
                  type="email"
                  value={accounts.adminEmail}
                  onChange={(event) => update('adminEmail', event.target.value)}
                  placeholder="admin@example.com"
                />
              </FormField>
              <FormField
                label="Admin password (optional)"
                htmlFor="admin-password"
                hint="Held in memory only."
              >
                <PasswordInput
                  id="admin-password"
                  value={accounts.adminPassword}
                  onChange={(event) =>
                    update('adminPassword', event.target.value)
                  }
                />
              </FormField>
              {env.mailpitUrl && <div className="flex items-end">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => void checkMailpit()}
                  loading={mailpitStatus === 'checking'}
                  leftIcon={<Server className="h-4 w-4" />}
                >
                  Check Mailpit
                </Button>
              </div>}
            </div>

            {mailpitStatus !== 'unknown' ? (
              <Alert tone={mailpitStatus === 'online' ? 'success' : 'error'}>
                {mailpitStatus === 'online' ? (
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mailpit is reachable
                    at <span className="mono">{env.mailpitUrl}</span>.
                  </span>
                ) : (
                  <span>
                    Mailpit is not reachable at{' '}
                    <span className="mono">{env.mailpitUrl}</span>. Verification and
                    reset tokens must be copied manually.
                  </span>
                )}
              </Alert>
            ) : null}

            {env.mailpitUrl && <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Info className="h-3.5 w-3.5" />
              <span>
                Mailpit UI:{' '}
                <a
                  href={`${env.mailpitUrl}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-violet-600 hover:underline dark:text-violet-400"
                >
                  open inbox <ExternalLink className="h-3 w-3" />
                </a>
              </span>
            </div>}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

const Row = ({
  label,
  value,
  mono = false,
}: {
  label: string
  value: string
  mono?: boolean
}) => (
  <div className="flex flex-col gap-0.5 border-b border-slate-200/70 pb-2 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between dark:border-white/8">
    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
      {label}
    </span>
    <span
      className={`text-slate-700 dark:text-slate-200 ${mono ? 'mono text-[11px]' : 'font-medium'}`}
    >
      {value}
    </span>
  </div>
)
