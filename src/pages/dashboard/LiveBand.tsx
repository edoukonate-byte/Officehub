import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Armchair, DoorOpen, Inbox, UtensilsCrossed } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { tr } from '../../i18n'

const today = () => new Date().toISOString().slice(0, 10)
interface Live { desks: number; desksBusy: number; rooms: number; roomsBusy: number; open: number; fresh: number; meals: number; perDay: { d: string; n: number }[]; byStatus: [string, number][] }

// Bandeau « en direct » : chiffres du moment, rafraîchis toutes les 30 secondes.
export default function LiveBand({ name }: { name: string }) {
  const [v, setV] = useState<Live | null>(null); const [at, setAt] = useState('')
  const load = useCallback(async () => {
    const now = new Date().toISOString(), since = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10)
    const [d, db, r, rb, rq, ml] = await Promise.all([
      supabase.from('desk_cells').select('id', { count: 'exact', head: true }).eq('kind', 'desk'),
      supabase.from('desk_bookings').select('desk_id, released_at').lte('start_at', now).gt('end_at', now),
      supabase.from('rooms').select('id', { count: 'exact', head: true }).eq('is_active', true),
      supabase.from('room_bookings').select('room_id').eq('status', 'confirmed').lte('starts_at', now).gt('ends_at', now),
      supabase.from('workplace_requests').select('status, created_at').gte('created_at', since + 'T00:00:00Z'),
      supabase.from('meal_orders').select('quantity, status').eq('order_date', today())])
    const busy = new Set((db.data ?? []).filter(b => !b.released_at || b.released_at > now).map(b => b.desk_id))
    const reqs = rq.data ?? []
    const open = await supabase.from('workplace_requests').select('status').not('status', 'in', '(resolved,closed)')
    const st = new Map<string, number>(); (open.data ?? []).forEach(x => st.set(x.status, (st.get(x.status) ?? 0) + 1))
    const days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 86400000).toISOString().slice(0, 10))
    setV({ desks: d.count ?? 0, desksBusy: busy.size, rooms: r.count ?? 0, roomsBusy: new Set((rb.data ?? []).map(x => x.room_id)).size,
      open: (open.data ?? []).length, fresh: st.get('new') ?? 0,
      meals: (ml.data ?? []).filter(m => m.status !== 'cancelled').reduce((s, m) => s + (m.quantity ?? 1), 0),
      perDay: days.map(day => ({ d: day, n: reqs.filter(x => x.created_at.slice(0, 10) === day).length })), byStatus: [...st.entries()] })
    setAt(new Date().toISOString().slice(11, 19))
  }, [])
  useEffect(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i) }, [load])

  const Tile = ({ to, icon: Icon, title, value, sub, pct, color }: { to: string; icon: any; title: string; value: string | number; sub?: string; pct?: number; color: string }) =>
    <Link to={to} className="card group p-4 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between"><span className="text-xs text-slate-500">{title}</span><span className={`grid h-8 w-8 place-items-center rounded-lg text-white ${color}`}><Icon size={16} /></span></div>
      <div className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{value}</div>
      {pct !== undefined && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full transition-all duration-700 ${color}`} style={{ width: `${pct}%` }} /></div>}
      {sub && <div className="mt-1 text-xs text-slate-400">{sub}</div>}</Link>
  const max = Math.max(1, ...(v?.perDay.map(x => x.n) ?? [1]))
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-bold tracking-tight text-brand">{name ? tr('d.hello', { name }) : tr('nav.dashboard')}</h1>
      <span className="flex items-center gap-2 text-xs text-slate-500"><span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" /></span>{tr('d.live')}{at && ` · ${tr('d.updated', { t: at })}`}</span></div>
    {v && <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile to="/workspace/desks" icon={Armchair} color="bg-emerald-500" title={tr('d.desksNow')} value={`${v.desksBusy} / ${v.desks}`} pct={v.desks ? v.desksBusy / v.desks * 100 : 0} />
        <Tile to="/workspace/rooms" icon={DoorOpen} color="bg-sky-500" title={tr('d.roomsNow')} value={`${v.roomsBusy} / ${v.rooms}`} pct={v.rooms ? v.roomsBusy / v.rooms * 100 : 0} />
        <Tile to="/requests" icon={Inbox} color="bg-brand" title={tr('d.openReq')} value={v.open} sub={tr('d.toTake', { n: v.fresh })} />
        <Tile to="/canteen/manage" icon={UtensilsCrossed} color="bg-fuchsia-500" title={tr('d.mealsToday')} value={v.meals} /></div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="card p-4"><div className="mb-3 text-xs text-slate-500">{tr('d.perDay')}</div>
          <div className="flex h-24 items-end gap-2">{v.perDay.map(x => <div key={x.d} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[10px] text-slate-500">{x.n || ''}</span><div className="w-full rounded-t bg-brand/80 transition-all duration-700" style={{ height: `${Math.max(4, x.n / max * 100)}%` }} />
            <span className="text-[10px] text-slate-400">{x.d.slice(8)}</span></div>)}</div></div>
        <div className="card p-4"><div className="mb-3 text-xs text-slate-500">{tr('d.byStatus')}</div>
          <div className="space-y-2">{v.byStatus.length === 0 ? <span className="text-sm text-slate-400">—</span> : v.byStatus.map(([s, n]) => <div key={s} className="flex items-center gap-2 text-sm">
            <span className="w-28 truncate text-slate-600">{s.replace(/_/g, ' ')}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand" style={{ width: `${n / Math.max(...v.byStatus.map(x => x[1])) * 100}%` }} /></div><b>{n}</b></div>)}</div></div></div>
    </>}
    <h2 className="pt-2 text-sm font-medium text-slate-600">{tr('d.history')}</h2>
  </section>
}
