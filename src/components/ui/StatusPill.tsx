import { CheckCircle2, Circle, CircleSlash, Loader2, XCircle } from 'lucide-react'
import type { TestStatus } from '../../types/api.types'
import { Badge, type BadgeTone } from './Badge'

const statusStyles: Record<
  TestStatus,
  { tone: BadgeTone; icon: typeof Circle; label: string }
> = {
  'not-run': { tone: 'neutral', icon: Circle, label: 'Not run' },
  running: { tone: 'info', icon: Loader2, label: 'Running' },
  passed: { tone: 'success', icon: CheckCircle2, label: 'Passed' },
  failed: { tone: 'danger', icon: XCircle, label: 'Failed' },
  skipped: { tone: 'warning', icon: CircleSlash, label: 'Skipped' },
}

export const TestStatusPill = ({ status }: { status: TestStatus }) => {
  const style = statusStyles[status]
  const Icon = style.icon
  return (
    <Badge tone={style.tone}>
      <Icon
        className={`h-3 w-3 ${status === 'running' ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      {style.label}
    </Badge>
  )
}

export const HttpStatusPill = ({ status }: { status: number | null }) => {
  if (status === null) {
    return <Badge tone="danger">Network</Badge>
  }

  const tone: BadgeTone =
    status >= 200 && status < 300
      ? 'success'
      : status >= 300 && status < 400
        ? 'warning'
        : 'danger'

  return <Badge tone={tone}>{status}</Badge>
}
