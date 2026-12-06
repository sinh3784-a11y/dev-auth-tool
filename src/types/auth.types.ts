import { isUserRole, type User } from './user.types'

export interface AuthResponse {
  accessToken: string
  tokenType: string
  expiresIn: number
  user: User
}

export interface CsrfResponse {
  headerName: string
  token: string
}

export function assertAuthResponse(value: unknown): asserts value is AuthResponse {
  const auth = value as Partial<AuthResponse> | null
  const user = auth?.user
  if (typeof auth?.accessToken !== 'string' || !auth.accessToken ||
      typeof auth.tokenType !== 'string' || auth.tokenType.toLowerCase() !== 'bearer' ||
      typeof auth.expiresIn !== 'number' || !Number.isFinite(auth.expiresIn) || auth.expiresIn <= 0 ||
      typeof user?.id !== 'number' || typeof user.name !== 'string' || typeof user.email !== 'string' ||
      !isUserRole(user.role) || typeof user.enabled !== 'boolean' || typeof user.createdAt !== 'string') {
    throw new Error('The backend returned an invalid authentication response.')
  }
}

export function assertCsrfResponse(value: unknown): asserts value is CsrfResponse {
  const csrf = value as Partial<CsrfResponse> | null
  if (typeof csrf?.headerName !== 'string' || csrf.headerName.toLowerCase() !== 'x-xsrf-token' ||
      typeof csrf.token !== 'string' || !csrf.token) {
    throw new Error('The backend returned an invalid CSRF response.')
  }
}

export interface MessageResponse {
  message: string
}

export interface RegisterRequest {
  name: string
  email: string
  password: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface VerifyEmailRequest {
  token: string
}

export interface ResendVerificationRequest {
  email: string
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ResetPasswordRequest {
  token: string
  newPassword: string
  confirmPassword: string
}

export interface DecodedAccessToken {
  sub?: string
  iss?: string
  aud?: string | string[]
  exp?: number
  iat?: number
  jti?: string
  role?: string
  token_type?: string
  token_version?: number
}
