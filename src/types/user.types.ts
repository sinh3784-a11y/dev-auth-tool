export const USER_ROLES = ['ADMIN', 'STAFF', 'CUSTOMER'] as const

export type UserRole = (typeof USER_ROLES)[number]

export interface User {
  id: number
  name: string
  email: string
  role: UserRole
  enabled: boolean
  createdAt: string
}

export const isUserRole = (value: unknown): value is UserRole =>
  typeof value === 'string' &&
  (USER_ROLES as readonly string[]).includes(value)

export interface AdminUser extends Omit<User, 'createdAt'> {
  emailVerified: boolean
  emailVerifiedAt: string | null
}

export interface UserPage {
  content: AdminUser[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  first: boolean
  last: boolean
}
