import { useRateCooldown } from '../../hooks/useRateCooldown'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AtSign, Send } from 'lucide-react'
import { toast } from 'sonner'
import { authApi } from '../../api/auth.api'
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '../../schemas/auth.schemas'
import { emailAuthError, resetRequestAccepted } from '../../utils/emailAuth'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { FormField } from '../ui/Field'
import { Input } from '../ui/Input'

export const ForgotPasswordForm = () => {
  const [result, setResult] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  const cooldown = useRateCooldown('/auth/forgot-password')

  const onSubmit = handleSubmit(async (values) => {
    if (cooldown > 0) return
    setResult(null)
    setFormError(null)
    try {
      await authApi.forgotPassword(values)
      setResult(resetRequestAccepted)
      toast.success('Reset request accepted')
    } catch (error) {
      const message = emailAuthError(error, 'request')
      setFormError(message)
      toast.error('Request failed', { description: message })
    }
  })

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {formError ? <Alert tone="error">{formError}</Alert> : null}
      {result ? (
        <Alert tone="success" title="Request accepted">
          {result}
        </Alert>
      ) : null}

      <FormField
        label="Email"
        htmlFor="forgot-email"
        error={errors.email?.message}
        hint="The backend always returns the same response to prevent account enumeration."
        required
      >
        <Input
          id="forgot-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          leftIcon={<AtSign className="h-4 w-4" />}
          invalid={Boolean(errors.email)}
          {...register('email')}
        />
      </FormField>

      <Button
        type="submit"
        className="w-full"
        loading={isSubmitting}
        disabled={cooldown > 0}
        leftIcon={<Send className="h-4 w-4" />}
      >
        {cooldown > 0 ? `Try again in ${cooldown}s` : 'Send reset link'}
      </Button>
    </form>
  )
}
