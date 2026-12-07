import { useCallback, useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, MailCheck, Send } from 'lucide-react'
import { toast } from 'sonner'
import { authApi } from '../../api/auth.api'
import {
  resendVerificationSchema,
  verifyEmailSchema,
  type ResendVerificationFormValues,
  type VerifyEmailFormValues,
} from '../../schemas/auth.schemas'
import { emailAuthError, verificationRequestAccepted } from '../../utils/emailAuth'
import { Alert } from '../ui/Alert'
import { useRateCooldown } from '../../hooks/useRateCooldown'
import { Button } from '../ui/Button'
import { FormField } from '../ui/Field'
import { Input } from '../ui/Input'

export const VerifyEmailForm = ({
  initialToken = '',
  initialEmail = '',
  autoVerify = false,
}: {
  initialToken?: string
  initialEmail?: string
  autoVerify?: boolean
}) => {
  const [verificationMessage, setVerificationMessage] = useState<string | null>(
    null,
  )
  const [verificationError, setVerificationError] = useState<string | null>(null)
  const autoRan = useRef(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<VerifyEmailFormValues>({
    resolver: zodResolver(verifyEmailSchema),
    defaultValues: { token: initialToken },
  })

  const resendForm = useForm<ResendVerificationFormValues>({
    resolver: zodResolver(resendVerificationSchema),
    defaultValues: { email: initialEmail },
  })

  const verifyCooldown = useRateCooldown('/auth/verify-email')
  const resendCooldown = useRateCooldown('/auth/resend-verification')
  const [autoSubmitting, setAutoSubmitting] = useState(
    autoVerify && Boolean(initialToken) && verifyCooldown === 0,
  )

  const verify = useCallback(async (token: string) => {
    setVerificationMessage(null)
    setVerificationError(null)
    try {
      await authApi.verifyEmail({ token })
      reset({ token: '' })
      setVerificationMessage('Email verified successfully.')
      toast.success('Email verified')
    } catch (error) {
      const message = emailAuthError(error, 'verify')
      setVerificationError(message)
      toast.error('Verification failed', { description: message })
    }
  }, [reset])

  useEffect(() => {
    if (autoVerify && initialToken && !autoRan.current) {
      autoRan.current = true
      if (verifyCooldown > 0) return
      void Promise.resolve().then(() => verify(initialToken)).finally(() => setAutoSubmitting(false))
    }
  }, [autoVerify, initialToken, verify, verifyCooldown])

  const onVerify = handleSubmit(async (values) => {
    if (autoSubmitting || verifyCooldown > 0) return
    await verify(values.token)
  })

  const onResend = resendForm.handleSubmit(async (values) => {
    if (resendCooldown > 0) return
    setVerificationMessage(null)
    setVerificationError(null)
    try {
      await authApi.resendVerification(values)
      resendForm.setValue('email', values.email)
      toast.success('Resend request accepted', {
        description: verificationRequestAccepted,
      })
      setVerificationError(null)
      setVerificationMessage(verificationRequestAccepted)
    } catch (error) {
      const message = emailAuthError(error, 'request')
      toast.error('Resend failed', { description: message })
      setVerificationError(message)
    }
  })

  return (
    <div className="space-y-6">
      {verificationMessage ? (
        <Alert tone="success" title="Verification response">
          {verificationMessage}
        </Alert>
      ) : null}
      {verificationError ? (
        <Alert tone="error" title="Verification failed">
          {verificationError}
        </Alert>
      ) : null}

      <form onSubmit={onVerify} className="space-y-4" noValidate>
        <FormField
          label="Verification token"
          htmlFor="verify-token"
          error={errors.token?.message}
          hint="Read automatically from ?token= when you arrive from the email link."
          required
        >
          <Input
            id="verify-token"
            type="password"
            autoComplete="off"
            placeholder="43-character verification token"
            leftIcon={<MailCheck className="h-4 w-4" />}
            invalid={Boolean(errors.token)}
            className="mono text-xs"
            {...register('token')}
          />
        </FormField>

        <Button
          type="submit"
          className="w-full"
          loading={isSubmitting || autoSubmitting}
          disabled={verifyCooldown > 0}
          leftIcon={<CheckCircle2 className="h-4 w-4" />}
        >
          {verifyCooldown > 0 ? `Try again in ${verifyCooldown}s` : 'Verify email'}
        </Button>
      </form>

      <div className="space-y-3 border-t border-slate-200/80 pt-5 dark:border-white/8">
        <div>
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Resend verification email
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            The backend applies a cooldown and always returns a neutral message.
          </p>
        </div>

        <form onSubmit={onResend} className="space-y-3" noValidate>
          <FormField
            label="Email"
            htmlFor="resend-email"
            error={resendForm.formState.errors.email?.message}
            required
          >
            <Input
              id="resend-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              invalid={Boolean(resendForm.formState.errors.email)}
              {...resendForm.register('email')}
            />
          </FormField>

          <Button
            type="submit"
            variant="outline"
            className="w-full"
            loading={resendForm.formState.isSubmitting}
            disabled={resendCooldown > 0}
            leftIcon={<Send className="h-4 w-4" />}
          >
            {resendCooldown > 0 ? `Try again in ${resendCooldown}s` : 'Resend verification'}
          </Button>
        </form>
      </div>

    </div>
  )
}
