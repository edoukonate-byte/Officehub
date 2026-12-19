import { useEffect, useState } from 'react'
import { supabase, formatDate } from '../../lib/supabase'
import { t, tr } from '../../i18n'
import { useAuth } from '../../auth/AuthContext'
import LiveBand from './LiveBand'

const today = () => new Date().toISOString().slice(0, 10)  // office time == UTC (Africa/Dakar)
const inDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`

function Card({ title, value, hint }: { title: string; value: string | number; hint?: string }) {
  return <div className="card p-4"><div className="text-xs text-slate-500">{title}</div><div className="mt-1 text-2xl font-semibold text-brand">{value}</div>{hint && <div className="text-xs text-slate-400">{hint}</div>}</div>
}

export default function DashboardPage() {
  const { fullName } = useAuth()
  const [days, setDays] = useState(30); const [data, setData] = useState<any>(null); const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    (async () => {
      setData(null); setError(null)
      const since = new Date(Date.now() - days * 86400000).toISOString()
      const [rq, eq, ct, bk] = await Promise.all([
        supabase.from('workplace_requests').select('status, priority, created_at, resolved_at').gte('created_at', since),
        supabase.from('equipment').select('state, next_maintenance_on'),
        supabase.from('vendor_contracts').select('id').gte('end_date', today()).lte('end_date', inDays(60)),
        supabase.from('room_bookings').select('title, starts_at, ends_at, room_id, rooms(name)').eq('status', 'confirmed')
          .gte('ends_at', new Date().toISOString()).order('starts_at').limit(50)])
      const err = rq.error || eq.error || ct.error || bk.error; if (err) return setError(err.message)
      const r = rq.data ?? [], e = eq.data ?? [], b = bk.data ?? []
      const open = (s: string) => s !== 'resolved' && s !== 'closed'
      const done = r.filter(x => x.resolved_at)
      const avgH = done.length ? done.reduce((s, x) => s + (new Date(x.resolved_at!).getTime() - new Date(x.created_at).getTime()), 0) / done.length / 3600000 : null
      const dayEnd = new Date(today() + 'T23:59:59+00:00').getTime()
      const todays = b.filter(x => new Date(x.starts_at).getTime() <= dayEnd)
      const mins = todays.reduce((s, x) => { const a = Math.max(new Date(x.starts_at).getTime(), new Date(today() + 'T08:00:00+00:00').getTime()), z = Math.min(new Date(x.ends_at).getTime(), new Date(today() + 'T18:00:00+00:00').getTime()); return s + Math.max(0, z - a) / 60000 }, 0)
      const roomCount = new Set(b.map((x: any) => x.room_id)).size
      setData({
        total: r.length, fresh: r.filter(x => x.status === 'new').length, inProgress: r.filter(x => x.status === 'in_progress').length,
        urgent: r.filter(x => x.priority === 'urgent' && open(x.status)).length, resolved: r.filter(x => x.status === 'resolved' || x.status === 'closed').length,
        avgH, ok: e.filter(x => x.state === 'operational').length, faulty: e.filter(x => x.state === 'faulty' || x.state === 'in_repair').length,
        maint: e.filter(x => x.next_maintenance_on && x.next_maintenance_on >= today() && x.next_maintenance_on <= inDays(30)).length, contracts: (ct.data ?? []).length,
        bookingsToday: todays.length, occupancy: roomCount ? Math.round(mins / (600 * roomCount) * 100) : 0, next: b.slice(0, 5) })
    })()
  }, [days])

  async function exportCsv() {
    const since = new Date(Date.now() - days * 86400000).toISOString()
    const { data: rows, error } = await supabase.from('workplace_requests').select('ref, title, category, priority, status, created_at, resolved_at, due_date').gte('created_at', since).order('created_at')
    if (error) return setError(error.message)
    const head = ['ref', 'title', 'category', 'priority', 'status', 'created_at', 'resolved_at', 'due_date']
    const csv = [head.join(','), ...(rows ?? []).map(r => head.map(h => csvCell((r as any)[h])).join(','))].join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = `requests-last-${days}-days.csv`; a.click()
  }

  return <div className="mx-auto max-w-5xl space-y-6">
    <LiveBand name={fullName.trim().split(/\s+/)[0] ?? ''} />
    <div className="flex items-center justify-end">
      <div className="flex gap-2"><select className="input w-40" value={days} onChange={e => setDays(Number(e.target.value))}>{[7, 30, 90, 365].map(d => <option key={d} value={d}>{tr('d.last', { n: d })}</option>)}</select>
        <button className="btn" onClick={exportCsv}>{tr('d.export')}</button></div></div>
    {error && <p className="text-sm text-red-600">{error}</p>}
    {!data && !error ? <p className="text-slate-500">{t.loading}</p> : data && <>
      <section><h2 className="mb-2 text-sm font-medium text-slate-600">{tr('c.requests')}</h2><div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Card title={tr('d.total')} value={data.total} /><Card title={tr('d.new')} value={data.fresh} /><Card title={tr('d.inProgress')} value={data.inProgress} />
        <Card title={tr('d.urgentOpen')} value={data.urgent} /><Card title={tr('d.resolved')} value={data.resolved} /><Card title={tr('d.avg')} value={data.avgH == null ? '—' : data.avgH < 48 ? `${data.avgH.toFixed(1)} h` : `${(data.avgH / 24).toFixed(1)} ${tr('d.unitDay')}`} /></div></section>
      <section><h2 className="mb-2 text-sm font-medium text-slate-600">{tr('nav.facilities')}</h2><div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card title={tr('d.opEquip')} value={data.ok} /><Card title={tr('d.faulty')} value={data.faulty} /><Card title={tr('d.maintDue')} value={data.maint} /><Card title={tr('d.contractsRenew')} value={data.contracts} /></div></section>
      <section><h2 className="mb-2 text-sm font-medium text-slate-600">{tr('nav.rooms')}</h2><div className="grid gap-3 md:grid-cols-3">
        <Card title={tr('d.bookingsToday')} value={data.bookingsToday} /><Card title={tr('d.occupancy')} value={`${data.occupancy}%`} hint={tr('d.occHint')} />
        <div className="card p-4 text-sm"><div className="mb-1 text-xs text-slate-500">{tr('d.next')}</div>
          {data.next.length === 0 ? <span className="text-slate-400">{t.empty}</span> : data.next.map((x: any, i: number) => <div key={i}>{formatDate(x.starts_at)} · {x.rooms?.name}</div>)}</div></div></section>
    </>}
  </div>
}
