import { Navigate, useLocation } from 'react-router-dom'
import { useAppSelector } from '@/store/hooks'

export function ProtectedRoute({ children }) {
  const { isAuthenticated, token } = useAppSelector((s) => s.auth)
  const location = useLocation()

  if (!isAuthenticated || !token) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return children
}

export function GuestRoute({ children }) {
  const { isAuthenticated, token } = useAppSelector((s) => s.auth)

  if (isAuthenticated && token) {
    return <Navigate to="/" replace />
  }

  return children
}
