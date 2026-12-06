import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Skeleton } from '../components/ui/Skeleton'
import { useAuth } from '../hooks/useAuth'

export const RouteLoading = () => (
  <div className="space-y-4" aria-busy="true" aria-label="Loading session">
    <Skeleton className="h-8 w-64" />
    <Skeleton className="h-4 w-96 max-w-full" />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
    <Skeleton className="h-64 w-full" />
  </div>
)

export const ProtectedRoute = () => {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <RouteLoading />
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}
