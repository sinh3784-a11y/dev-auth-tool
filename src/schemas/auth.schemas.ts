import { z } from 'zod'

const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .email('Enter a valid email address')
  .max(255, 'Email must be at most 255 characters')

const withinBcryptLimit = (password: string) =>
  new TextEncoder().encode(password).length <= 72

const passwordSchema = z
  .string()
  .min(1, 'Password is required')
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .refine(withinBcryptLimit, 'Password must be at most 72 UTF-8 bytes')

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Name is required')
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must be at most 100 characters'),
    email: z
      .string()
      .trim()
      .min(1, 'Email is required')
      .email('Enter a valid email address')
      .max(255, 'Email must be at most 255 characters'),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  })

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Enter a valid email address')
    .max(72, 'Login email must be at most 72 characters'),
  password: z
    .string()
    .min(1, 'Password is required')
    .max(72, 'Password must be at most 72 characters')
    .refine(withinBcryptLimit, 'Password must be at most 72 UTF-8 bytes'),
})

export const forgotPasswordSchema = z.object({
  email: emailSchema,
})

export const resendVerificationSchema = z.object({
  email: emailSchema,
})

export const verifyEmailSchema = z.object({
  token: z
    .string()
    .trim()
    .min(1, 'Verification token is required')
    .regex(/^[A-Za-z0-9_-]{43}$/, 'Verification tokens are 43 URL-safe characters'),
})

export const resetPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(1, 'Reset token is required')
      .regex(/^[A-Za-z0-9_-]{43}$/, 'Reset tokens are 43 URL-safe characters'),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm the new password'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  })

export type RegisterFormValues = z.infer<typeof registerSchema>
export type LoginFormValues = z.infer<typeof loginSchema>
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>
export type ResendVerificationFormValues = z.infer<
  typeof resendVerificationSchema
>
export type VerifyEmailFormValues = z.infer<typeof verifyEmailSchema>
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>
