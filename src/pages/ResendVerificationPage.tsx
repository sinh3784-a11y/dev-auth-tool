import { useState } from 'react'
import { authApi } from '../api/auth.api'
import { Alert, Button, Card, CardBody, FormField, Input, PageHeader } from '../components/ui'
import { useRateCooldown } from '../hooks/useRateCooldown'
import { emailAuthError, verificationRequestAccepted } from '../utils/emailAuth'

export const ResendVerificationPage = () => {
  const cooldown = useRateCooldown('/auth/resend-verification')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  return <div className="space-y-5">
    <PageHeader title="Resend Verification" />
    <Card className="max-w-xl"><CardBody>
      <form className="space-y-4" onSubmit={async (event) => {
        event.preventDefault()
        if (busy || cooldown > 0) return
        setBusy(true)
        setMessage('')
        setError(false)
        try {
          await authApi.resendVerification({ email: email.trim() })
          setMessage(verificationRequestAccepted)
        } catch (failure) {
          setError(true)
          setMessage(emailAuthError(failure, 'request'))
        } finally {
          setBusy(false)
        }
      }}>
        {message && <Alert tone={error ? 'error' : 'info'}>{message}</Alert>}
        <FormField label="Email" htmlFor="resend-email" required>
          <Input id="resend-email" type="email" required maxLength={255} autoComplete="email"
            value={email} onChange={(event) => setEmail(event.target.value)} />
        </FormField>
        <Button type="submit" loading={busy} disabled={cooldown > 0}>
          {cooldown > 0 ? `Try again in ${cooldown}s` : 'Request verification email'}
        </Button>
      </form>
    </CardBody></Card>
  </div>
}
