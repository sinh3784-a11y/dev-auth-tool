import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { userApi } from '../api/user.api'
import { Alert, Button, Card, CardBody, FormField, PageHeader, PasswordInput } from '../components/ui'
import { parseApiError } from '../utils/errors'
import { getPasswordStrength } from '../utils/password'

const fields = [
  ['currentPassword', 'Current password'],
  ['newPassword', 'New password'],
  ['confirmPassword', 'Confirm new password'],
] as const

export const ChangePasswordPage = () => {
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const strength = getPasswordStrength(passwords.newPassword)

  return (
    <div className="space-y-5">
      <PageHeader title="Change Password" description="Changing your password signs you out across devices." />
      <Card className="max-w-xl">
        <CardBody>
          <form className="space-y-4" onSubmit={async (event) => {
            event.preventDefault()
            const { currentPassword, newPassword, confirmPassword } = passwords
            if (Object.values(passwords).some((value) => new TextEncoder().encode(value).length > 72)) {
              setError('Passwords must contain at most 72 UTF-8 bytes.')
              return
            }
            if (newPassword !== confirmPassword || currentPassword === newPassword) {
              setError(newPassword !== confirmPassword ? 'New passwords must match.' : 'Choose a different password.')
              return
            }
            setBusy(true)
            setError('')
            try {
              await userApi.changePassword(passwords)
              toast.success('Password changed. Previous access credentials and refresh sessions were invalidated. Sign in with your new password.')
              navigate('/login', { replace: true })
            } catch (failure) {
              setError(parseApiError(failure).message)
            } finally {
              setBusy(false)
            }
          }}>
            {error && <Alert tone="error">{error}</Alert>}
            {fields.map(([key, label]) => (
              <FormField key={key} label={label} htmlFor={key} required
                hint={key === 'newPassword' ? `${strength.label}. ${strength.suggestions.join('. ')}` : undefined}>
                <PasswordInput id={key} autoComplete={key === 'currentPassword' ? 'current-password' : 'new-password'}
                  required minLength={key === 'currentPassword' ? undefined : 8} maxLength={72}
                  value={passwords[key]} onChange={(event) => setPasswords({ ...passwords, [key]: event.target.value })} />
              </FormField>
            ))}
            <Button type="submit" loading={busy}>Change password</Button>
          </form>
        </CardBody>
      </Card>
    </div>
  )
}
