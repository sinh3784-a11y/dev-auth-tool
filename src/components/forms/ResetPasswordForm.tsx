import { useRateCooldown } from '../../hooks/useRateCooldown'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { KeyRound, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { authApi } from '../../api/auth.api'
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '../../schemas/auth.schemas'
import { emailAuthError } from '../../utils/emailAuth'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { FormField } from '../ui/Field'
import { Input } from '../ui/Input'
import { PasswordInput } from '../ui/PasswordInput'

export const ResetPasswordForm = ({
  initialToken = '',
}: {
  initialToken?: string
}) => {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      token: initialToken,
      newPassword: '',
      confirmPassword: '',
    },
  })

  const cooldown = useRateCooldown('/auth/reset-password')

  const onSubmit = handleSubmit(async (values) => {
    if (cooldown > 0) return
    setFormError(null)
    try {
      await authApi.resetPassword(values)
      reset({ token: '', newPassword: '', confirmPassword: '' })
      toast.success('Password reset successfully. Sign in with your new password.')
      void navigate('/login', { replace: true })
    } catch (error) {
      const message = emailAuthError(error, 'reset')
      setFormError(message)
      toast.error('Password reset failed', { description: message })
    }
  })

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {formError ? <Alert tone="error">{formError}</Alert> : null}
      <FormField
        label="Reset token"
        htmlFor="reset-token"
        error={errors.token?.message}
        hint="43 URL-safe characters. It is also read from ?token= in the reset email link."
        required
      >
        <Input
          id="reset-token"
          type="password"
          autoComplete="off"
          placeholder="Paste the token from the reset email"
          leftIcon={<KeyRound className="h-4 w-4" />}
          invalid={Boolean(errors.token)}
          className="mono text-xs"
          {...register('token')}
        />
      </FormField>

      <FormField
        label="New password"
        htmlFor="reset-new-password"
        error={errors.newPassword?.message}
        required
      >
        <PasswordInput
          id="reset-new-password"
          autoComplete="new-password"
          placeholder="New password"
          invalid={Boolean(errors.newPassword)}
          {...register('newPassword')}
        />
      </FormField>

      <FormField
        label="Confirm new password"
        htmlFor="reset-confirm-password"
        error={errors.confirmPassword?.message}
        required
      >
        <PasswordInput
          id="reset-confirm-password"
          autoComplete="new-password"
          placeholder="Repeat the new password"
          invalid={Boolean(errors.confirmPassword)}
          {...register('confirmPassword')}
        />
      </FormField>

      <Button
        type="submit"
        className="w-full"
        loading={isSubmitting}
        disabled={cooldown > 0}
        leftIcon={<RotateCcw className="h-4 w-4" />}
      >
        {cooldown > 0 ? `Try again in ${cooldown}s` : 'Reset password'}
      </Button>
    </form>
  )
}
