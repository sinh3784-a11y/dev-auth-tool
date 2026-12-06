import { Navigate, Outlet, useLocation } from 'react-router-dom'
import type { UserRole } from '../types/user.types'
import { useAuth } from '../hooks/useAuth'
import { RouteLoading } from './ProtectedRoute'

export const RoleRoute = ({ allowed }: { allowed: UserRole[] }) => {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <RouteLoading />
  }

  if (status !== 'authenticated' || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (!allowed.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />
  }

  return <Outlet />
}
