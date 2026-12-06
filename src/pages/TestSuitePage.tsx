import { useCallback, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  CircleSlash,
  FlaskConical,
  Lock,
  MailCheck,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TestTube2,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert } from '../components/ui/Alert'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { JsonViewer } from '../components/ui/JsonViewer'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { TestStatusPill } from '../components/ui/StatusPill'
import { Tabs, type TabItem } from '../components/ui/Tabs'
import { useAuth } from '../hooks/useAuth'
import { useTestResults } from '../hooks/useTestResults'
import { unsafeTestsAllowed } from '../config/env'
import {
  AUTH_TEST_CASES,
  clearTestCookie,
  TEST_CATEGORY_LABELS,
  type TestCategory,
  type TestContext,
  type TestDefinition,
  type TestOutcome,
} from '../services/authTestSuite'
import {
  getTestAccounts,
} from '../stores/testAccountStore'
import {
  resetTestResults,
  setTestResult,
} from '../stores/testRunStore'
import { withAuthSessionLock } from '../services/authSessionLock'
import { tokenStore } from '../utils/tokenStore'
import { getApiLogs } from '../stores/apiLogStore'
import { sanitizeBody, sanitizeText } from '../utils/sanitize'

type Filter = 'all' | TestCategory

type PendingRun = { test: TestDefinition }

const duration = (start: number): number =>
  Math.max(0, Math.round(performance.now() - start))

export const TestSuitePage = () => {
  const { status: authStatus } = useAuth()
  const { results } = useTestResults()
  const [outcomes, setOutcomes] = useState<Record<string, TestOutcome>>({})
  const [filter, setFilter] = useState<Filter>('all')
  const [runningId, setRunningId] = useState<string | null>(null)
  const [runningAll, setRunningAll] = useState(false)
  const [pending, setPending] = useState<PendingRun | null>(null)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [contextState, setContextState] = useState({
    verified: false,
    hasAccessToken: false,
  })
  const contextRef = useRef<TestContext>({
    accounts: getTestAccounts(),
  })

  const unsafeAllowed = unsafeTestsAllowed() && authStatus === 'unauthenticated'

  const categories = useMemo(() => {
    const seen: TestCategory[] = []
    AUTH_TEST_CASES.forEach((test) => {
      if (!seen.includes(test.category)) {
        seen.push(test.category)
      }
    })
    return seen
  }, [])

  const tabItems = useMemo<TabItem<Filter>[]>(() => {
    const items: TabItem<Filter>[] = [
      { id: 'all', label: 'All', count: AUTH_TEST_CASES.length },
    ]
    categories.forEach((category) => {
      items.push({
        id: category,
        label: TEST_CATEGORY_LABELS[category],
        count: AUTH_TEST_CASES.filter((test) => test.category === category)
          .length,
      })
    })
    return items
  }, [categories])

  const visibleTests = useMemo(
    () =>
      filter === 'all'
        ? AUTH_TEST_CASES
        : AUTH_TEST_CASES.filter((test) => test.category === filter),
    [filter],
  )

  const summary = useMemo(() => {
    const counts = {
      passed: 0,
      failed: 0,
      skipped: 0,
      'not-run': 0,
      running: 0,
    }
    AUTH_TEST_CASES.forEach((test) => {
      const status = results[test.id]?.status ?? 'not-run'
      counts[status] += 1
      if (status === 'not-run' && outcomes[test.id]) {
        const outcome = outcomes[test.id]
        counts['not-run'] -= 1
        if (outcome.skipped) {
          counts.skipped += 1
        } else if (outcome.passed) {
          counts.passed += 1
        } else {
          counts.failed += 1
        }
      }
    })
    return counts
  }, [results, outcomes])

  const isBusy = runningAll || runningId !== null

  const recordOutcome = useCallback(
    (test: TestDefinition, outcome: TestOutcome, elapsed: number) => {
      setOutcomes((current) => ({ ...current, [test.id]: outcome }))
      setTestResult(
        test.id,
        outcome.skipped ? 'skipped' : outcome.passed ? 'passed' : 'failed',
        elapsed,
      )
    },
    [],
  )

  const runOne = useCallback(
    async (test: TestDefinition): Promise<TestOutcome> => {
      contextRef.current.accounts = getTestAccounts()
      setRunningId(test.id)
      setTestResult(test.id, 'running')
      const started = performance.now()
      const previous = new Set(getApiLogs().map((entry) => entry.id))

      let outcome: TestOutcome
      try {
        const run = () => test.run(contextRef.current)
        outcome = test.safe ? await run() : await withAuthSessionLock(async () => {
          if (!unsafeAllowed || tokenStore.hasRefreshSession()) {
            return { passed: false, skipped: true, actual: 'A separate signed-out development profile is required.' }
          }
          try {
            return await run()
          } finally {
            await clearTestCookie(contextRef.current)
          }
        })
      } catch (error) {
        outcome = {
          passed: false,
          actual:
            error instanceof Error ? error.message : 'Unexpected test error',
        }
      }

      const exchanges = getApiLogs().filter((entry) => !previous.has(entry.id)).reverse()
      outcome = {
        ...outcome,
        actual: sanitizeText(outcome.actual),
        details: {
          assertion: sanitizeBody(outcome.details),
          requests: exchanges.map(({ method, url, status, durationMs }) => ({ method, url, status, durationMs })),
        },
      }
      recordOutcome(test, outcome, duration(started))
      setRunningId(null)
      setContextState({
        verified: Boolean(contextRef.current.verified),
        hasAccessToken: Boolean(contextRef.current.accessToken),
      })

      if (outcome.skipped) {
        toast(`Skipped ${test.id}`, { description: outcome.actual })
      } else if (outcome.passed) {
        toast.success(`${test.id} passed`, { description: outcome.actual })
      } else {
        toast.error(`${test.id} failed`, { description: outcome.actual })
      }

      return outcome
    },
    [recordOutcome, unsafeAllowed],
  )

  const runAll = useCallback(async () => {
    setRunningAll(true)
    setProgress({ done: 0, total: AUTH_TEST_CASES.length })

    try {
      for (let index = 0; index < AUTH_TEST_CASES.length; index += 1) {
        const test = AUTH_TEST_CASES[index]
        if (!test.safe) {
          recordOutcome(
            test,
            {
              passed: false,
              skipped: true,
              actual: 'Skipped: run state-changing cases individually in an isolated development profile.',
            },
            0,
          )
        } else {
          await runOne(test)
        }
        setProgress({ done: index + 1, total: AUTH_TEST_CASES.length })
      }
      toast.success('Test run finished')
    } finally {
      setRunningAll(false)
    }
  }, [recordOutcome, runOne])

  const runSingle = useCallback(
    async (test: TestDefinition) => {
      await runOne(test)
    },
    [runOne],
  )

  const requestSingle = (test: TestDefinition) => {
    if (!test.safe) {
      if (!unsafeAllowed) {
        toast.error('Destructive tests are disabled here', {
          description:
            'Use a separate signed-out browser profile with VITE_ALLOW_UNSAFE_TESTS=true in development.',
        })
        return
      }
      setPending({ test })
      return
    }
    void runSingle(test)
  }

  const requestAll = () => void runAll()

  const confirmPending = () => {
    if (!pending) {
      return
    }
    const action = pending
    setPending(null)
    void runSingle(action.test)
  }

  const pendingUnsafeCount = AUTH_TEST_CASES.filter((test) => !test.safe).length

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Security lab"
        title="Authentication test suite"
        description="Ordered, real-backend test cases with explicit safety gates. Nothing is marked passed unless the observed response matches the documented contract."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                resetTestResults()
                setOutcomes({})
                toast.success('Stored results cleared')
              }}
              disabled={isBusy}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Reset results
            </Button>
            <Button
              size="sm"
              onClick={requestAll}
              loading={runningAll}
              disabled={runningId !== null}
              leftIcon={<Play className="h-3.5 w-3.5" />}
            >
              Run read-only tests
            </Button>
          </div>
        }
      />

      <Alert tone="warning" title="This suite changes backend state">
        Running the suite creates dedicated test accounts, sends real emails
        through Mailpit, rotates refresh cookies and can change the test
        account password. Login and logout tests may replace the current browser
        session. Never point it at real user accounts.
        <span className="mt-2 block">
          <Link
            to="/settings"
            className="font-semibold underline underline-offset-2"
          >
            Configure dedicated test accounts
          </Link>
          .
        </span>
      </Alert>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryTile icon={CheckCircle2} label="Passed" value={summary.passed} tone="text-emerald-600 dark:text-emerald-300" />
        <SummaryTile icon={XCircle} label="Failed" value={summary.failed} tone="text-rose-600 dark:text-rose-300" />
        <SummaryTile icon={CircleSlash} label="Skipped" value={summary.skipped} tone="text-amber-600 dark:text-amber-300" />
        <SummaryTile icon={FlaskConical} label="Not run" value={summary['not-run']} tone="text-slate-500 dark:text-slate-300" />
        <SummaryTile icon={Lock} label="Destructive" value={pendingUnsafeCount} tone="text-violet-600 dark:text-violet-300" />
      </div>

      {runningAll ? (
        <div className="surface p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-2">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              Running test catalog…
            </span>
            <span className="mono">
              {progress.done}/{progress.total}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-600 to-indigo-400 transition-all"
              style={{
                width: `${progress.total === 0 ? 0 : Math.round((progress.done / progress.total) * 100)}%`,
              }}
            />
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader
          title="Test context"
          description="Dedicated accounts used by the suite. Credentials remain in memory only."
          actions={
            <div className="flex flex-wrap gap-2">
              <Badge tone={unsafeAllowed ? 'warning' : 'success'}>
                <ShieldAlert className="h-3 w-3" />
                {unsafeAllowed ? 'Unsafe tests enabled' : 'Unsafe tests disabled'}
              </Badge>

            </div>
          }
        />
        <CardBody className="grid gap-3 text-xs text-slate-600 dark:text-slate-400 sm:grid-cols-2 lg:grid-cols-4">
          <ContextFact
            label="Test account"
            value={getTestAccounts().email}
            mono
          />
          <ContextFact
            label="Display name"
            value={getTestAccounts().accountName}
          />
          <ContextFact
            label="Verified in context"
            value={contextState.verified ? 'yes' : 'no'}
          />
          <ContextFact
            label="Access token"
            value={
              contextState.hasAccessToken
                ? 'present'
                : tokenStore.getAccessToken()
                  ? 'present (app)'
                  : 'none'
            }
          />
        </CardBody>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs items={tabItems} value={filter} onChange={setFilter} />
        {!unsafeAllowed ? (
          <Badge tone="neutral">
            <Lock className="h-3 w-3" /> Destructive cases auto-skipped
          </Badge>
        ) : null}
      </div>

      <div className="space-y-3">
        {visibleTests.map((test) => {
          const outcome = outcomes[test.id]
          const status = results[test.id]?.status ?? 'not-run'
          const locked = !test.safe && !unsafeAllowed
          return (
            <Card key={test.id}>
              <CardHeader
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="mono rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-white/10 dark:text-slate-400">
                      {test.id}
                    </span>
                    {test.name}
                  </span>
                }
                description={test.description}
                actions={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="neutral">
                      {TEST_CATEGORY_LABELS[test.category]}
                    </Badge>
                    <Badge tone={test.safe ? 'success' : 'danger'}>
                      {test.safe ? (
                        <ShieldCheck className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {test.safe ? 'Safe' : 'Destructive'}
                    </Badge>
                    {test.requiresMailpit ? (
                      <Badge tone="info">
                        <MailCheck className="h-3 w-3" /> Mailpit
                      </Badge>
                    ) : null}
                    {test.requiresAdmin ? (
                      <Badge tone="danger">
                        <Lock className="h-3 w-3" /> ADMIN
                      </Badge>
                    ) : null}
                    <TestStatusPill status={status} />
                  </div>
                }
              />
              <CardBody className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="surface-muted p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      Preconditions
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {test.preconditions}
                    </p>
                  </div>
                  <div className="surface-muted p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      Expected
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {test.expected}
                    </p>
                  </div>
                </div>

                {outcome ? (
                  <Alert
                    tone={
                      outcome.skipped
                        ? 'warning'
                        : outcome.passed
                          ? 'success'
                          : 'error'
                    }
                    title={
                      outcome.skipped
                        ? 'Skipped'
                        : outcome.passed
                          ? 'Observed pass'
                          : 'Observed failure'
                    }
                  >
                    {outcome.actual}
                  </Alert>
                ) : null}

                {outcome?.details !== undefined ? (
                  <JsonViewer
                    value={outcome.details}
                    expandable
                    defaultOpen={false}
                    maxHeight="14rem"
                  />
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    {results[test.id]
                      ? `${results[test.id].status} · ${results[test.id].durationMs} ms`
                      : 'Not executed in this browser'}
                  </span>
                  <Button
                    size="sm"
                    variant={test.safe ? 'outline' : 'danger'}
                    onClick={() => requestSingle(test)}
                    loading={runningId === test.id}
                    disabled={isBusy && runningId !== test.id ? true : locked}
                    leftIcon={
                      locked ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )
                    }
                  >
                    {locked ? 'Locked' : 'Run test'}
                  </Button>
                </div>
              </CardBody>
            </Card>
          )
        })}
      </div>

      <Modal
        open={pending !== null}
        onClose={() => setPending(null)}
        title="Confirm destructive test run"
        description="These cases create or modify backend state using dedicated test accounts."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={confirmPending}
              leftIcon={<TestTube2 className="h-3.5 w-3.5" />}
            >
              I understand, run
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
          <Alert tone="warning">
            The suite will create accounts, send real verification and reset
            emails through Mailpit, rotate refresh cookies and may change the
            generated account password. Use a separate browser profile with no real signed-in sessions.
          </Alert>
          {pending ? (
            <div className="surface-muted p-3">
              <p className="mono text-[10px] text-slate-400 dark:text-slate-500">
                {pending.test.id}
              </p>
              <p className="mt-1 font-semibold text-slate-700 dark:text-slate-200">
                {pending.test.name}
              </p>
              <p className="mt-1">{pending.test.expected}</p>
            </div>
          ) : (
            <p>
              Running the full catalog executes{' '}
              <span className="font-semibold">{AUTH_TEST_CASES.length}</span>{' '}
              cases, including{' '}
              <span className="font-semibold">{pendingUnsafeCount}</span>{' '}
              destructive cases.
            </p>
          )}
        </div>
      </Modal>
    </div>
  )
}

const SummaryTile = ({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof CheckCircle2
  label: string
  value: number
  tone: string
}) => (
  <div className="surface flex items-center gap-2.5 p-3.5">
    <Icon className={`h-4 w-4 ${tone}`} aria-hidden="true" />
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
        {value}
      </p>
    </div>
  </div>
)

const ContextFact = ({
  label,
  value,
  mono = false,
}: {
  label: string
  value: string
  mono?: boolean
}) => (
  <div>
    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
      {label}
    </p>
    <p
      className={`mt-0.5 truncate text-slate-700 dark:text-slate-200 ${mono ? 'mono text-[11px]' : ''}`}
    >
      {value}
    </p>
  </div>
)
