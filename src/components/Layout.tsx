import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Home, Inbox, LogOut, LayoutDashboard, DoorOpen, Wrench, UtensilsCrossed, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { useLang, tr } from '../i18n'
import LanguageSwitcher from './LanguageSwitcher'

export default function Layout() {
  const { role, fullName } = useAuth(); const { lang } = useLang(); const nav = useNavigate()
  const isOM = role === 'office_manager'; const { pathname } = useLocation()
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap transition-colors ${isActive ? 'bg-brand-100 font-medium text-brand-700' : 'text-slate-600 hover:bg-black/5'}`
  const signOut = async () => { await supabase.auth.signOut(); nav('/login') }
  const links = <>
    <NavLink to="/" end className={link}><Home size={16} />{tr('h.nav')}</NavLink>
    {isOM && <NavLink to="/dashboard" className={link}><LayoutDashboard size={16} />{tr('nav.dashboard')}</NavLink>}
    <NavLink to="/requests" className={link}><Inbox size={16} />{isOM ? tr('c.requests') : tr('c.myRequests')}</NavLink>
    <NavLink to="/rooms" className={link}><DoorOpen size={16} />{tr('nav.rooms')}</NavLink>
    <NavLink to="/canteen" className={link}><UtensilsCrossed size={16} />{tr('k.nav.canteen')}</NavLink>
    {isOM && <NavLink to="/users" className={link}><Users size={16} />{tr('u.nav')}</NavLink>}
    {isOM && <NavLink to="/facilities" className={link}><Wrench size={16} />{tr('nav.facilities')}</NavLink>}
  </>
  // Collaborateur : pas de menu latéral, une barre simple et un bouton « Accueil » vers les gros boutons.
  if (!isOM) return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-black/5 bg-white/80 px-4 py-3 backdrop-blur-xl md:px-8">
        <Link to="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-slate-900">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand text-sm text-white">O</span>OfficeHub</Link>
        <div className="flex items-center gap-3">
          {pathname !== '/' && <Link to="/" className="btn flex items-center gap-1.5"><Home size={15} />{tr('h.nav')}</Link>}
          <LanguageSwitcher />
          <span className="hidden max-w-40 truncate text-xs text-slate-500 sm:block">{fullName}</span>
          <button className="flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900" onClick={signOut}><LogOut size={15} /><span className="hidden sm:inline">{tr('c.signOut')}</span></button></div>
      </header>
      <main className="mx-auto max-w-6xl p-4 md:p-8"><div key={lang}><Outlet /></div></main>
    </div>)
  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-60 flex-col border-r border-black/5 bg-white/70 p-3 backdrop-blur-xl md:flex">
        <div className="mb-5 flex items-center gap-2 px-3 pt-2 text-[15px] font-semibold tracking-tight text-slate-900">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-brand text-xs text-white">O</span>OfficeHub</div>
        <nav className="flex-1 space-y-0.5">{links}</nav>
        <div className="space-y-2 border-t border-black/5 px-3 pt-3">
          <LanguageSwitcher />
          <div className="truncate text-xs text-slate-500">{fullName}</div>
          <button className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900" onClick={signOut}><LogOut size={15} />{tr('c.signOut')}</button>
        </div>
      </aside>
      <header className="border-b border-black/5 bg-white/70 p-3 backdrop-blur-xl md:hidden">
        <div className="mb-2 flex items-center justify-between"><span className="font-semibold tracking-tight">OfficeHub</span>
          <div className="flex items-center gap-3"><LanguageSwitcher />
            <button className="flex items-center gap-1 text-sm text-slate-600" onClick={signOut}><LogOut size={15} />{tr('c.signOut')}</button></div></div>
        <nav className="flex gap-1 overflow-x-auto">{links}</nav>
      </header>
      <main className="min-w-0 flex-1 p-4 md:p-8"><div key={lang}><Outlet /></div></main>
    </div>
  )
}
