import { Navigate, useLocation } from 'react-router-dom'
import { useAppSelector } from '@/store/hooks'
import { ROUTE_PERMISSIONS, getDefaultPath, hasPermission } from '@/lib/permissions'

export function ProtectedRoute({ children }) {
  const { isAuthenticated, token, user } = useAppSelector((s) => s.auth)
  const location = useLocation()

  if (!isAuthenticated || !token) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Exact match first, then longest prefix (nested paths like /reports/combined)
  const required =
    ROUTE_PERMISSIONS[location.pathname] ||
    Object.entries(ROUTE_PERMISSIONS)
      .filter(([route]) => route !== '/' && location.pathname.startsWith(`${route}/`))
      .sort((a, b) => b[0].length - a[0].length)[0]?.[1]

  const permissions = user?.permissions || []
  if (required && !hasPermission(permissions, required)) {
    const fallback = getDefaultPath(permissions)
    if (fallback === location.pathname) {
      return <Navigate to="/login" replace />
    }
    return <Navigate to={fallback} replace />
  }

  return children
}

export function GuestRoute({ children }) {
  const { isAuthenticated, token, user } = useAppSelector((s) => s.auth)

  if (isAuthenticated && token) {
    return <Navigate to={getDefaultPath(user?.permissions)} replace />
  }

  return children
}
