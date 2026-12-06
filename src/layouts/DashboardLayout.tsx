import { useState } from 'react'
import {
  Activity,
  ChevronRight,
  FlaskConical,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  MailCheck,
  Menu,
  Moon,
  RotateCcw,
  Server,
  Settings,
  ShieldCheck,
  Sun,
  Terminal,
  UserRound,
  X,
} from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { toast } from 'sonner'
import { Badge } from '../components/ui/Badge'
import { Button, ButtonLink } from '../components/ui/Button'
import { env } from '../config/env'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { cn } from '../utils/cn'

const navigation = [
  {
    label: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }],
  },
  {
    label: 'Authentication',
    items: [
      { to: '/register', label: 'Register', icon: UserRound },
      { to: '/login', label: 'Login', icon: LogIn },
      { to: '/verify-email', label: 'Verify Email', icon: MailCheck },
      { to: '/resend-verification', label: 'Resend Verification', icon: MailCheck },
      { to: '/forgot-password', label: 'Forgot password', icon: KeyRound },
      { to: '/reset-password', label: 'Reset password', icon: RotateCcw },
    ],
  },
  {
    label: 'Account Management',
    items: [
      { to: '/profile', label: 'My Profile', icon: UserRound },
      { to: '/change-password', label: 'Change Password', icon: KeyRound },
      { to: '/session', label: 'Session and Tokens', icon: Server },
    ],
  },
  {
    label: 'Administration',
    items: [{ to: '/admin', label: 'User Management', icon: UserRound }],
  },
  {
    label: 'Security labs',
    items: [
      { to: '/jwt', label: 'JWT Lab', icon: KeyRound },
      { to: '/rate-limiting', label: 'Rate Limiting Lab', icon: Activity },
      { to: '/authorization', label: 'Authorization', icon: ShieldCheck },
      { to: '/csrf', label: 'CSRF lab', icon: KeyRound },
      { to: '/test-suite', label: 'Test suite', icon: FlaskConical },
    ],
  },
  {
    label: 'Developer',
    items: [
      { to: '/api-logs', label: 'API inspector', icon: Terminal },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
] as const

const Sidebar = ({ onNavigate }: { onNavigate?: () => void }) => {
  const { isAdmin } = useAuth()
  return (
  <div className="flex h-full flex-col">
    <div className="flex items-center gap-3 px-5 py-5">
      <Link
        to="/"
        onClick={onNavigate}
        className="flex items-center gap-3"
        aria-label="Cinema Auth Lab home"
      >
        <span className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-500 text-white shadow-lg shadow-violet-900/30">
          <Activity className="h-5 w-5" aria-hidden="true" />
        </span>
        <span>
          <span className="block text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
            Cinema Auth Lab
          </span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
            Auth testing console
          </span>
        </span>
      </Link>
    </div>

    <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Primary">
      {navigation.filter((group) => group.label !== 'Administration' || isAdmin).map((group) => (
        <div key={group.label}>
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-600">
            {group.label}
          </p>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={'end' in item ? item.end : false}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition',
                      isActive
                        ? 'bg-violet-500/10 text-violet-700 dark:bg-violet-500/12 dark:text-violet-200'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive
                            ? 'text-violet-600 dark:text-violet-300'
                            : 'text-slate-400 dark:text-slate-500',
                        )}
                        aria-hidden="true"
                      />
                      <span className="flex-1 truncate">{item.label}</span>
                      <ChevronRight
                        className={cn(
                          'h-3.5 w-3.5 opacity-0 transition group-hover:opacity-60',
                          isActive ? 'opacity-60' : '',
                        )}
                        aria-hidden="true"
                      />
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        </div>
      ))}
    </nav>

    <div className="mx-3 mb-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/8 dark:bg-white/[0.025]">
      <div className="flex items-center gap-2">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Security posture
        </p>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Access tokens live in memory. Refresh tokens remain in an HttpOnly
        cookie and are never readable from JavaScript.
      </p>
    </div>
  </div>
  )
}

export const DashboardLayout = () => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const { status, user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const handleLogout = async () => {
    setSigningOut(true)
    try {
      await logout()
      toast.success('Signed out')
    } catch {
      toast.error('Could not sign out. Try again when the backend is reachable.')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="hidden border-r border-slate-200/70 bg-white/60 backdrop-blur-xl lg:block dark:border-white/8 dark:bg-white/[0.02]">
        <div className="sticky top-0 h-screen">
          <Sidebar />
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            role="presentation"
          />
          <aside className="relative h-full w-72 border-r border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0a0a12]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/75 backdrop-blur-xl dark:border-white/8 dark:bg-[#08080d]/80">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>

            <div className="hidden items-center gap-2 text-xs text-slate-500 dark:text-slate-400 sm:flex">
              <span className="mono truncate rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] dark:border-white/10 dark:bg-white/5">
                {env.apiUrl}
              </span>
              <Badge tone={env.isProduction ? 'danger' : 'brand'}>
                {env.appEnv.toUpperCase()}
              </Badge>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </Button>

              {status === 'loading' ? (
                <Badge tone="neutral">Restoring session…</Badge>
              ) : user ? (
                <div className="flex items-center gap-2">
                  <Link
                    to="/profile"
                    className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white/70 px-2.5 py-1.5 text-left transition hover:border-violet-300 sm:flex dark:border-white/10 dark:bg-white/5 dark:hover:border-violet-500/40"
                  >
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-violet-500/15 text-[10px] font-bold text-violet-700 dark:text-violet-300">
                      {user.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block max-w-[120px] truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        {user.name}
                      </span>
                      <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                        {user.role}
                      </span>
                    </span>
                  </Link>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleLogout()}
                    loading={signingOut}
                    leftIcon={<LogOut className="h-3.5 w-3.5" />}
                  >
                    <span className="hidden sm:inline">Sign out</span>
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <ButtonLink to="/register" variant="ghost" size="sm">
                    Register
                  </ButtonLink>
                  <ButtonLink
                    to="/login"
                    variant="primary"
                    size="sm"
                    leftIcon={<LogIn className="h-3.5 w-3.5" />}
                  >
                    Sign in
                  </ButtonLink>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>

        <footer className="border-t border-slate-200/70 px-4 py-4 text-[11px] text-slate-400 sm:px-6 dark:border-white/8 dark:text-slate-600">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {env.appName} · backend contract driven · no simulated success
              states
            </span>
            <span className="mono">Cinema Ticket Booking API v1</span>
          </div>
        </footer>
      </div>
    </div>
  )
}
