import { useRateCooldown } from '../../hooks/useRateCooldown'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AtSign, LogIn } from 'lucide-react'
import { toast } from 'sonner'
import { env } from '../../config/env'
import { useAuth } from '../../hooks/useAuth'
import { loginSchema, type LoginFormValues } from '../../schemas/auth.schemas'
import { parseApiError } from '../../utils/errors'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { FormField } from '../ui/Field'
import { Input } from '../ui/Input'
import { PasswordInput } from '../ui/PasswordInput'

interface LocationState {
  from?: { pathname?: string }
}

export const LoginForm = () => {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [formError, setFormError] = useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = useState(false)
  const [attemptedEmail, setAttemptedEmail] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const cooldown = useRateCooldown('/auth/login')

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setNeedsVerification(false)
    setAttemptedEmail(values.email)

    try {
      const response = await login(values)
      toast.success(`Welcome back, ${response.user.name}`)
      const state = location.state as LocationState | null
      navigate(state?.from?.pathname ?? '/', { replace: true })
    } catch (error) {
      const parsed = parseApiError(error)
      setFormError(parsed.message)
      setNeedsVerification(
        parsed.status === 403 &&
          parsed.message.toLowerCase().includes('verification'),
      )
      toast.error('Login failed', { description: parsed.message })
    }
  })

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {formError ? (
        <Alert tone="error" title={needsVerification ? 'Email verification required' : undefined}>
          <p>{formError}</p>
          {needsVerification && env.recoveryAvailable ? (
            <p className="mt-2">
              <Link
                to={`/verify-email?email=${encodeURIComponent(attemptedEmail)}`}
                className="font-semibold underline underline-offset-2"
              >
                Open the email verification lab
              </Link>
            </p>
          ) : null}
        </Alert>
      ) : null}

      <FormField label="Email" htmlFor="login-email" error={errors.email?.message} required>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          leftIcon={<AtSign className="h-4 w-4" />}
          invalid={Boolean(errors.email)}
          {...register('email')}
        />
      </FormField>

      <FormField
        label="Password"
        htmlFor="login-password"
        error={errors.password?.message}
        required
      >
        <PasswordInput
          id="login-password"
          autoComplete="current-password"
          placeholder="Your password"
          invalid={Boolean(errors.password)}
          {...register('password')}
        />
      </FormField>

      <Button
        type="submit"
        className="w-full"
        loading={isSubmitting}
        disabled={cooldown > 0}
        leftIcon={<LogIn className="h-4 w-4" />}
      >
        {cooldown > 0 ? `Try again in ${cooldown}s` : 'Sign in'}
      </Button>

      <div className="flex items-center justify-between text-xs">
        {env.recoveryAvailable ? <Link
          to="/forgot-password"
          className="font-medium text-violet-600 hover:underline dark:text-violet-400"
        >
          Forgot password?
        </Link> : <span>Password recovery is unavailable in staging.</span>}
        <Link
          to="/register"
          className="font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          Create an account
        </Link>
      </div>
    </form>
  )
}
