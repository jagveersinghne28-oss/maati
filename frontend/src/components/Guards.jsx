import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/Auth'

export function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="page-loading"><span className="spinner" /></div>
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />
  return children
}
