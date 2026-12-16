import { Navigate } from 'react-router-dom'
import { ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { t } from '../i18n/en'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return <p className="p-8 text-slate-500">{t.loading}</p>
  return session ? <>{children}</> : <Navigate to="/login" replace />
}
// UI guard only: real protection is enforced by RLS in the database.
export function RequireManager({ children }: { children: ReactNode }) {
  const { role } = useAuth()
  return role === 'office_manager' ? <>{children}</> : <Navigate to="/" replace />
}
