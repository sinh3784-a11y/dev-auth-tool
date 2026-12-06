import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { userApi } from '../api/user.api'
import { Alert, Badge, Button, Card, CardBody, Input, Modal, PageHeader, Skeleton } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import type { AdminUser, UserPage } from '../types/user.types'
import { parseApiError } from '../utils/errors'
import { formatDateTime } from '../utils/format'

export const AdminUsersPage = () => {
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(10)
  const [revision, setRevision] = useState(0)
  const requestKey = JSON.stringify([page, size, search, revision])
  const [queryResult, setQueryResult] = useState<{ key: string; data?: UserPage; error?: string }>()
  const loading = queryResult?.key !== requestKey
  const result = loading ? undefined : queryResult?.data
  const error = loading ? undefined : queryResult?.error
  const [detail, setDetail] = useState<AdminUser | null>(null)
  const [detailId, setDetailId] = useState<number | null>(null)
  const [detailError, setDetailError] = useState('')
  const [action, setAction] = useState<'status' | 'role' | null>(null)
  const [saving, setSaving] = useState(false)
  const canManage = detail && detail.id !== user?.id && ['CUSTOMER', 'STAFF'].includes(detail.role)

  useEffect(() => {
    const controller = new AbortController()
    void userApi.list(page, size, search, controller.signal).then((data) => {
      if (!controller.signal.aborted) setQueryResult({ key: requestKey, data })
    }).catch((failure) => {
      if (!controller.signal.aborted) setQueryResult({ key: requestKey, error: parseApiError(failure).message })
    })
    return () => controller.abort()
  }, [page, size, search, requestKey])

  useEffect(() => {
    if (detailId === null) return
    const controller = new AbortController()
    void userApi.detail(detailId, controller.signal).then((data) => {
      if (!controller.signal.aborted) setDetail(data)
    }).catch((failure) => {
      if (!controller.signal.aborted) setDetailError(parseApiError(failure).message)
    })
    return () => controller.abort()
  }, [detailId])

  const close = () => {
    if (saving) return
    setDetailId(null)
    setDetail(null)
    setDetailError('')
    setAction(null)
  }

  const role = detail?.role === 'STAFF' ? 'CUSTOMER' : 'STAFF'
  const label = action === 'role' ? `Change role to ${role}` : detail?.enabled ? 'Disable account' : 'Enable account'

  const save = async () => {
    if (!detail || !canManage || !action || saving) return
    setSaving(true)
    setDetailError('')
    try {
      const updated = action === 'role'
        ? await userApi.setRole(detail.id, role)
        : await userApi.setEnabled(detail.id, !detail.enabled)
      setDetail(updated)
      setAction(null)
      setRevision((value) => value + 1)
      toast.success('Account updated')
    } catch (failure) {
      setDetailError(parseApiError(failure).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="User Management" description="Search accounts and manage eligible users."
        actions={<Button variant="outline" onClick={() => setRevision(revision + 1)} disabled={loading}>Refresh</Button>} />
      <Card>
        <CardBody className="space-y-4">
          <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => {
            event.preventDefault()
            setPage(0)
            setSearch(query.trim())
          }}>
            <Input aria-label="Search by name or email" placeholder="Search by name or email" maxLength={100}
              value={query} onChange={(event) => setQuery(event.target.value)} />
            <Button type="submit">Search</Button>
            <label className="flex items-center gap-2 text-sm">
              Page size
              <select className="surface-muted p-2" value={size} onChange={(event) => {
                setSize(Number(event.target.value))
                setPage(0)
              }}>
                {[10, 25, 50, 100].map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>
          </form>
          {loading ? <div role="status" aria-label="Loading users" className="space-y-2">
            {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-10" />)}
          </div> : error ? <Alert tone="error">{error}</Alert> : result && (
            <div className="space-y-3">
              {result.content.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full whitespace-nowrap text-left text-sm [&_td]:p-2 [&_th]:p-2">
                    <thead><tr>{['ID', 'Name', 'Email', 'Role', 'Status', 'Email verification', 'Actions'].map((header) =>
                      <th key={header} scope="col">{header}</th>
                    )}</tr></thead>
                    <tbody>{result.content.map((row) => (
                      <tr key={row.id} className="border-t border-slate-200 dark:border-white/10">
                        <td>{row.id}</td><td>{row.name}</td><td>{row.email}</td>
                        <td><Badge tone="info">{row.role}</Badge></td>
                        <td>{row.enabled ? 'Enabled' : 'Disabled'}</td>
                        <td>{row.emailVerified ? 'Verified' : 'Unverified'}</td>
                        <td><Button variant="outline" size="sm" aria-label={`Details for ${row.email}`}
                          onClick={() => setDetailId(row.id)}>Details</Button></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <p role="status">No users found on this page.</p>}
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <Button size="sm" variant="outline" disabled={result.first} onClick={() => setPage(result.page - 1)}>Previous</Button>
                <span>{result.totalElements} users · {result.totalPages ? `Page ${result.page + 1} of ${result.totalPages}` : 'No pages'}</span>
                <Button size="sm" variant="outline" disabled={result.last} onClick={() => setPage(result.page + 1)}>Next</Button>
              </div>
            </div>
          )}
        </CardBody>
      </Card>
      <Modal open={detailId !== null} onClose={close} title={action ? label : 'User details'}
        footer={action && <><Button variant="outline" disabled={saving} onClick={() => setAction(null)}>Back</Button>
          <Button variant="danger" loading={saving} onClick={() => void save()}>Confirm</Button></>}>
        <div className="space-y-3 text-sm">
          {detailError && <Alert tone="error">{detailError}</Alert>}
          {!detail && !detailError && <p role="status">Loading user details…</p>}
          {detail && <p className="break-all">{detail.name} · {detail.email}</p>}
          {detail && action && <p>{action === 'role' || detail.enabled
            ? 'This change invalidates previous access credentials and revokes refresh sessions. The user must sign in again once their account is enabled.'
            : 'This change allows the user to sign in again, subject to other account requirements.'}</p>}
          {detail && !action && <>
            <p>#{detail.id} · {detail.role} · {detail.enabled ? 'Enabled' : 'Disabled'}</p>
            <p>{detail.emailVerified ? `Email verified · ${formatDateTime(detail.emailVerifiedAt)}` : 'Email unverified'}</p>
            {canManage && <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setAction('status')}>{detail.enabled ? 'Disable' : 'Enable'} account</Button>
              <Button variant="outline" onClick={() => setAction('role')}>Change role to {role}</Button>
            </div>}
          </>}
        </div>
      </Modal>
    </div>
  )
}
