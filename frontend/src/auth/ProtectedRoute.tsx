import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { Loader } from '../components/Loader'

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  if (loading) return <Loader label="Checking your session..." />
  return user ? <Outlet /> : <Navigate to="/login" replace />
}

export function RoleRoute({ allowed }: { allowed: string[] }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return allowed.includes(user.role) ? <Outlet /> : <Navigate to="/" replace />
}
