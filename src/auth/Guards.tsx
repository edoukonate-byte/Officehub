import { Navigate } from 'react-router-dom'
import { ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { t } from '../i18n/en'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading, mustSetPassword } = useAuth()
  if (loading) return <p className="p-8 text-slate-500">{t.loading}</p>
  if (!session) return <Navigate to="/login" replace />
  // Une personne invitée doit d'abord choisir son mot de passe.
  return mustSetPassword ? <Navigate to="/set-password" replace /> : <>{children}</>
}
// UI guard only: real protection is enforced by RLS in the database.
export function RequireManager({ children }: { children: ReactNode }) {
  const { role } = useAuth()
  return role === 'office_manager' ? <>{children}</> : <Navigate to="/" replace />
}

// Page d'accueil selon le rôle : tableau de bord pour l'Office Manager, gros boutons pour les collaborateurs.
export function Index({ manager, employee }: { manager: ReactNode; employee: ReactNode }) {
  const { role } = useAuth()
  return <>{role === 'office_manager' ? manager : employee}</>
}
