import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { tr } from '../../i18n'

export default function CanteenLayout() {
  const { role } = useAuth()
  const tab = ({ isActive }: { isActive: boolean }) => `seg-btn ${isActive ? 'seg-btn-on' : ''}`
  return <div className="mx-auto max-w-5xl space-y-4">
    <div className="seg flex-wrap">
      <NavLink to="/canteen" end className={tab}>{tr('k.nav.order')}</NavLink>
      <NavLink to="/canteen/my" className={tab}>{tr('k.nav.my')}</NavLink>
      {role === 'office_manager' && <NavLink to="/canteen/manage" className={tab}>{tr('k.nav.manage')}</NavLink>}
    </div>
    <Outlet />
  </div>
}
