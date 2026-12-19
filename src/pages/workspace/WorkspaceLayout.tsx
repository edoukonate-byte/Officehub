import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { tr } from '../../i18n'

// « Espace du bureau » : salles de réunion, réservation de postes, et (Office Manager) gestion des espaces.
export default function WorkspaceLayout() {
  const { role } = useAuth()
  const tab = ({ isActive }: { isActive: boolean }) => `seg-btn ${isActive ? 'seg-btn-on' : ''}`
  return <div className="mx-auto max-w-6xl space-y-4">
    <div className="seg flex-wrap">
      <NavLink to="/workspace/rooms" className={tab}>{tr('w.tabRooms')}</NavLink>
      <NavLink to="/workspace/desks" className={tab}>{tr('w.tabDesks')}</NavLink>
      {role === 'office_manager' && <NavLink to="/workspace/plan" className={tab}>{tr('w.tabPlan')}</NavLink>}
    </div>
    <Outlet />
  </div>
}
