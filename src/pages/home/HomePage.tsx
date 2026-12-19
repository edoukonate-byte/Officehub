import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Inbox, DoorOpen, UtensilsCrossed, LayoutDashboard, Wrench, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthContext'
import { tr } from '../../i18n'

// Accueil : un bonjour, et de gros boutons vers chaque espace.
export default function HomePage() {
  const { role, session } = useAuth()
  const isOM = role === 'office_manager'
  const [name, setName] = useState('')
  useEffect(() => {
    if (session) supabase.from('profiles').select('full_name').eq('id', session.user.id).single()
      .then(({ data }) => setName((data?.full_name ?? '').trim().split(/\s+/)[0] ?? ''))
  }, [session])

  const tiles = [
    { to: '/requests', icon: Inbox, label: isOM ? tr('c.requests') : tr('c.myRequests'), text: tr('h.svcReq'), color: 'from-brand-500 to-brand-700' },
    { to: '/rooms', icon: DoorOpen, label: tr('nav.rooms'), text: tr('h.svcRoom'), color: 'from-sky-400 to-sky-600' },
    { to: '/canteen', icon: UtensilsCrossed, label: tr('k.nav.canteen'), text: tr('h.svcMeal'), color: 'from-fuchsia-500 to-brand-600' },
    ...(isOM ? [
      { to: '/dashboard', icon: LayoutDashboard, label: tr('nav.dashboard'), text: '', color: 'from-indigo-500 to-indigo-700' },
      { to: '/facilities', icon: Wrench, label: tr('nav.facilities'), text: '', color: 'from-slate-500 to-slate-700' },
      { to: '/users', icon: Users, label: tr('u.nav'), text: '', color: 'from-emerald-500 to-emerald-700' },
    ] : []),
  ]
  return <div className="mx-auto max-w-4xl space-y-8">
    <div className="pt-4 text-center md:pt-10">
      <h1 className="text-3xl font-bold tracking-tight text-brand md:text-4xl">{name ? tr('h.hello', { name }) : tr('h.nav')}</h1>
      <p className="mt-2 text-lg text-slate-600">{tr('h.heroText')}</p></div>
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {tiles.map(x => <Link key={x.to} to={x.to}
        className={`group flex min-h-40 flex-col justify-between rounded-3xl bg-gradient-to-br ${x.color} p-6 text-white shadow-lg transition hover:-translate-y-1 hover:shadow-xl`}>
        <x.icon size={36} />
        <div><div className="text-xl font-semibold">{x.label}</div>{x.text && <div className="mt-1 text-sm text-white/85">{x.text}</div>}</div></Link>)}
    </div></div>
}
