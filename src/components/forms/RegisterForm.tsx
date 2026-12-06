import { useRateCooldown } from '../../hooks/useRateCooldown'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AtSign, Check, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { authApi } from '../../api/auth.api'
import {
  registerSchema,
  type RegisterFormValues,
} from '../../schemas/auth.schemas'
import type { User } from '../../types/user.types'
import { parseApiError } from '../../utils/errors'
import { getPasswordStrength } from '../../utils/password'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { FormField } from '../ui/Field'
import { Input } from '../ui/Input'
import { JsonViewer } from '../ui/JsonViewer'
import { PasswordInput } from '../ui/PasswordInput'
import { cn } from '../../utils/cn'

const strengthColors = [
  'bg-rose-500',
  'bg-orange-500',
  'bg-amber-500',
  'bg-lime-500',
  'bg-emerald-500',
]

export const RegisterForm = ({
  onRegistered,
}: {
  onRegistered?: (user: User) => void
}) => {
  const [result, setResult] = useState<User | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    watch,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  })

  const password = watch('password')
  const strength = getPasswordStrength(password)

  const cooldown = useRateCooldown('/auth/register')

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setResult(null)

    try {
      const user = await authApi.register({
        name: values.name,
        email: values.email,
        password: values.password,
      })
      setResult(user)
      onRegistered?.(user)
      toast.success('Account created', {
        description:
          'Check your inbox if email verification is enabled on the backend.',
      })
      reset({
        name: '',
        email: values.email,
        password: '',
        confirmPassword: '',
      })
    } catch (error) {
      const parsed = parseApiError(error)
      const fields = Object.keys(parsed.fieldErrors)
      if (fields.length > 0) {
        fields.forEach((field) => {
          if (
            field === 'name' ||
            field === 'email' ||
            field === 'password' ||
            field === 'confirmPassword'
          ) {
            setError(field, {
              type: 'server',
              message: parsed.fieldErrors[field],
            })
          }
        })
      }

      if (parsed.status === 409) {
        setError('email', {
          type: 'server',
          message: parsed.message || 'Email already registered',
        })
      } else if (fields.length === 0) {
        setFormError(parsed.message)
      }
      toast.error('Registration failed', { description: parsed.message })
    }
  })

  return (
    <div className="space-y-5">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {formError ? <Alert tone="error">{formError}</Alert> : null}

        <FormField label="Name" htmlFor="register-name" error={errors.name?.message} required>
          <Input
            id="register-name"
            autoComplete="name"
            placeholder="Ada Lovelace"
            leftIcon={<UserRound className="h-4 w-4" />}
            invalid={Boolean(errors.name)}
            {...register('name')}
          />
        </FormField>

        <FormField
          label="Email"
          htmlFor="register-email"
          error={errors.email?.message}
          hint="The backend normalizes emails to lowercase."
          required
        >
          <Input
            id="register-email"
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
          htmlFor="register-password"
          error={errors.password?.message}
          hint="8–72 characters. BCrypt rejects passwords over 72 bytes."
          required
        >
          <PasswordInput
            id="register-password"
            autoComplete="new-password"
            placeholder="Create a strong password"
            invalid={Boolean(errors.password)}
            {...register('password')}
          />
        </FormField>

        <div className="space-y-1.5">
          <div className="flex gap-1" aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
              <span
                key={index}
                className={cn(
                  'h-1 flex-1 rounded-full bg-slate-200 dark:bg-white/10',
                  password && index < strength.score
                    ? strengthColors[strength.score]
                    : '',
                )}
              />
            ))}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {password ? (
              <>
                Strength: <span className="font-semibold">{strength.label}</span>
                {strength.suggestions.length > 0
                  ? ` — ${strength.suggestions[0]}`
                  : ''}
              </>
            ) : (
              'Password strength appears as you type.'
            )}
          </p>
        </div>

        <FormField
          label="Confirm password"
          htmlFor="register-confirm-password"
          error={errors.confirmPassword?.message}
          required
        >
          <PasswordInput
            id="register-confirm-password"
            autoComplete="new-password"
            placeholder="Repeat your password"
            invalid={Boolean(errors.confirmPassword)}
            {...register('confirmPassword')}
          />
        </FormField>

        <Button
          type="submit"
          className="w-full"
          loading={isSubmitting}
          disabled={cooldown > 0}
          leftIcon={<Check className="h-4 w-4" />}
        >
          {cooldown > 0 ? `Try again in ${cooldown}s` : 'Create account'}
        </Button>

        <p className="text-center text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
          The backend contract only accepts name, email and password. Confirm
          password is validated locally.
        </p>
      </form>

      {result ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            Registration response (HTTP 201)
          </p>
          <JsonViewer value={result} expandable />
        </div>
      ) : null}
    </div>
  )
}
