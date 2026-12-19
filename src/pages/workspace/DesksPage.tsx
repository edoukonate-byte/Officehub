import { useCallback, useEffect, useMemo, useState, FormEvent } from 'react'
import { DoorOpen, Leaf } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthContext'
import Modal from '../../components/Modal'
import { tr } from '../../i18n'
import { Site, Space, Cell, DBooking, toISO, todayStr, hhmm, effEnd, overlaps, sortCells, errMsg, releaseBooking } from './desks'

const nowTime = () => { const d = new Date(); d.setUTCMinutes(Math.ceil(d.getUTCMinutes() / 15) * 15, 0, 0); return d.toISOString().slice(11, 16) }
const defaultEnd = (start: string) => start >= '17:00' ? (start >= '23:00' ? '23:59' : `${String(Number(start.slice(0, 2)) + 1).padStart(2, '0')}:${start.slice(3)}`) : '18:00'

export default function DesksPage() {
  const { session, role, fullName } = useAuth(); const me = session?.user.id; const isOM = role === 'office_manager'
  const [sites, setSites] = useState<Site[]>([]); const [spaces, setSpaces] = useState<Space[]>([])
  const [siteId, setSiteId] = useState(''); const [spaceId, setSpaceId] = useState('')
  const [cells, setCells] = useState<Cell[]>([]); const [bookings, setBookings] = useState<DBooking[]>([]); const [mine, setMine] = useState<any[]>([])
  const [date, setDate] = useState(todayStr()); const [from, setFrom] = useState(nowTime); const [to, setTo] = useState(() => defaultEnd(nowTime()))
  const [open, setOpen] = useState<Cell | null>(null); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [loading, setLoading] = useState(true)

  useEffect(() => { (async () => {
    const [a, b] = await Promise.all([supabase.from('desk_sites').select('*').order('name'), supabase.from('desk_spaces').select('*').order('name')])
    const ss = (a.data ?? []) as Site[], sp = (b.data ?? []) as Space[]
    setSites(ss); setSpaces(sp)
    const s0 = ss[0]?.id ?? ''; setSiteId(s0); setSpaceId(sp.find(x => x.site_id === s0)?.id ?? ''); setLoading(false)
  })() }, [])

  const spacesOfSite = useMemo(() => spaces.filter(s => s.site_id === siteId), [spaces, siteId])
  const space = spaces.find(s => s.id === spaceId)

  const load = useCallback(async () => {
    if (!spaceId) { setCells([]); setBookings([]); return }
    const c = await supabase.from('desk_cells').select('*').eq('space_id', spaceId)
    const cs = (c.data ?? []) as Cell[]; setCells(cs)
    const ids = cs.filter(x => x.kind === 'desk').map(x => x.id)
    if (ids.length) {
      const b = await supabase.from('desk_bookings').select('*').in('desk_id', ids).lt('start_at', toISO(date, '23:59')).gt('end_at', toISO(date, '00:00'))
      setBookings((b.data ?? []) as DBooking[])
    } else setBookings([])
    if (me) {
      const m = await supabase.from('desk_bookings').select('*, desk_cells(label, desk_spaces(name, desk_sites(name)))')
        .eq('user_id', me).gt('end_at', new Date().toISOString()).is('released_at', null).order('start_at')
      setMine(m.data ?? [])
    }
  }, [spaceId, date, me])
  useEffect(() => { load() }, [load])
  useEffect(() => { const i = setInterval(load, 30000); return () => clearInterval(i) }, [load])   // le plan se met à jour tout seul

  const valid = from < to
  const [S, E] = [toISO(date, from), toISO(date, to)]
  const byDesk = useMemo(() => {
    const m = new Map<string, DBooking[]>()
    for (const b of bookings) if (effEnd(b) > b.start_at) m.set(b.desk_id, [...(m.get(b.desk_id) ?? []), b])
    return m
  }, [bookings])
  const taken = (id: string) => valid ? (byDesk.get(id) ?? []).find(b => overlaps(b, S, E)) : undefined
  const maxX = space?.cols ?? 0

  async function release(id: string) {
    const e = await releaseBooking(id); setMsg(e ? { ok: false, text: e } : { ok: true, text: tr('w.released') }); setOpen(null); load()
  }
  const setNow = () => { const n = nowTime(); setDate(todayStr()); setFrom(n); setTo(defaultEnd(n)) }

  if (loading) return <p className="text-slate-500">{tr('c.loading')}</p>
  if (!sites.length || !spaces.length) return <div className="card p-6 text-center text-slate-600"><p>{tr('w.noPlan')}</p>{isOM && <p className="mt-1 text-sm">{tr('w.noPlanOM')}</p>}</div>

  return <div className="space-y-4">
    <div className="card flex flex-wrap items-end gap-3 p-4">
      <label className="text-xs text-slate-500">{tr('w.site')}<select className="input mt-1 w-44" value={siteId} onChange={e => { setSiteId(e.target.value); setSpaceId(spaces.find(s => s.site_id === e.target.value)?.id ?? '') }}>
        {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="text-xs text-slate-500">{tr('w.space')}<select className="input mt-1 w-44" value={spaceId} onChange={e => setSpaceId(e.target.value)}>
        {spacesOfSite.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="text-xs text-slate-500">{tr('w.date')}<input className="input mt-1" type="date" value={date} onChange={e => setDate(e.target.value || todayStr())} /></label>
      <label className="text-xs text-slate-500">{tr('w.from')}<input className="input mt-1" type="time" step={900} value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label className="text-xs text-slate-500">{tr('w.to')}<input className="input mt-1" type="time" step={900} value={to} onChange={e => setTo(e.target.value)} /></label>
      <button className="btn" onClick={setNow}>{tr('w.now')}</button>
    </div>
    {!valid && <p className="text-sm text-red-600">{tr('w.errTime')}</p>}
    {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}

    <div className="card p-4">
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <span className="flex items-center gap-1.5"><i className="h-3.5 w-3.5 rounded bg-emerald-500" />{tr('w.free')}</span>
        <span className="flex items-center gap-1.5"><i className="h-3.5 w-3.5 rounded bg-red-500" />{tr('w.busy')}</span>
        <span className="flex items-center gap-1.5"><i className="h-3.5 w-3.5 rounded bg-red-500 ring-2 ring-brand ring-offset-1" />{tr('w.mine')}</span>
        <span className="text-slate-400">{tr('w.autoFree')}</span></div>
      <div className="overflow-auto"><div className="mx-auto grid gap-1" style={{ gridTemplateColumns: `repeat(${maxX}, minmax(0, 1fr))`, maxWidth: maxX * 72 }}>
        {space && Array.from({ length: space.rows * space.cols }).map((_, i) => {
          const x = i % space.cols, y = Math.floor(i / space.cols), c = cells.find(k => k.x === x && k.y === y)
          if (!c) return <div key={i} className="aspect-square rounded bg-slate-50" />
          if (c.kind === 'desk') {
            const b = taken(c.id), own = b && b.user_id === me
            return <button key={i} onClick={() => setOpen(c)} title={b ? `${c.label} · ${b.booked_name} ${hhmm(b.start_at)}–${hhmm(effEnd(b))}` : c.label ?? ''}
              className={`aspect-square overflow-hidden rounded p-0.5 text-center text-[10px] font-semibold leading-tight text-white shadow-sm transition hover:scale-105 ${b ? 'bg-red-500' : 'bg-emerald-500'} ${own ? 'ring-2 ring-brand ring-offset-1' : ''}`}>
              <div className="truncate">{c.label}</div>{b && <div className="truncate text-[9px] font-normal opacity-90">{b.booked_name.split(' ')[0]}</div>}</button>
          }
          const st = { wall: 'bg-slate-700', door: 'bg-amber-200 text-amber-800', room: 'bg-sky-100 text-sky-700', plant: 'bg-green-100 text-green-700' }[c.kind]
          return <div key={i} className={`grid aspect-square place-items-center overflow-hidden rounded text-[9px] ${st}`} title={c.label ?? ''}>
            {c.kind === 'door' ? <DoorOpen size={14} /> : c.kind === 'plant' ? <Leaf size={14} /> : c.kind === 'room' ? <span className="truncate px-0.5">{c.label}</span> : null}</div>
        })}</div></div>
    </div>

    <div className="grid gap-4 md:grid-cols-2">
      <section className="card p-4"><h2 className="mb-2 text-sm font-medium">{tr('w.myBookings')}</h2>
        {mine.length === 0 ? <p className="text-sm text-slate-500">{tr('w.noMine')}</p> : <ul className="space-y-2 text-sm">{mine.map(b => <li key={b.id} className="flex items-center justify-between gap-2">
          <span><b>{b.desk_cells?.label}</b> · {b.desk_cells?.desk_spaces?.desk_sites?.name} / {b.desk_cells?.desk_spaces?.name}<br /><span className="text-xs text-slate-500">{b.start_at.slice(0, 10)} · {hhmm(b.start_at)}–{hhmm(b.end_at)}</span></span>
          <button className="btn" onClick={() => release(b.id)}>{b.start_at > new Date().toISOString() ? tr('w.cancel') : tr('w.release')}</button></li>)}</ul>}</section>
      <section className="card p-4"><h2 className="mb-2 text-sm font-medium">{tr('w.dayBookings')}</h2>
        {bookings.filter(b => effEnd(b) > b.start_at).length === 0 ? <p className="text-sm text-slate-500">{tr('w.noneThatDay')}</p> : <ul className="space-y-1.5 text-sm">
          {[...bookings].filter(b => effEnd(b) > b.start_at).sort((a, b) => a.start_at.localeCompare(b.start_at)).map(b => <li key={b.id} className="flex items-center justify-between gap-2">
            <span><b>{cells.find(c => c.id === b.desk_id)?.label}</b> · {b.booked_name} <span className="text-xs text-slate-500">{hhmm(b.start_at)}–{hhmm(effEnd(b))}</span></span>
            {(isOM || b.user_id === me) && effEnd(b) > new Date().toISOString() && <button className="btn" onClick={() => release(b.id)}>{tr('w.release')}</button>}</li>)}</ul>}</section>
    </div>

    {open && <DeskModal cell={open} date={date} from={from} to={to} bookings={(byDesk.get(open.id) ?? []).slice().sort((a, b) => a.start_at.localeCompare(b.start_at))}
      defaultName={fullName} isOM={isOM} me={me} onClose={() => setOpen(null)} onRelease={release}
      onBooked={() => { setMsg({ ok: true, text: tr('w.booked') }); setOpen(null); load() }} />}
  </div>
}

function DeskModal({ cell, date, from, to, bookings, defaultName, isOM, me, onClose, onRelease, onBooked }: {
  cell: Cell; date: string; from: string; to: string; bookings: DBooking[]; defaultName: string; isOM: boolean; me?: string
  onClose: () => void; onRelease: (id: string) => void; onBooked: () => void }) {
  const [name, setName] = useState(defaultName); const [other, setOther] = useState(false)
  const [s, setS] = useState(from); const [e, setE] = useState(to); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  async function submit(ev: FormEvent) {
    ev.preventDefault(); setError(null)
    if (s >= e) return setError(tr('w.errTime'))
    if (name.trim().length < 2) return setError(tr('w.errName'))
    setBusy(true)
    const { error } = await supabase.from('desk_bookings').insert({ desk_id: cell.id, booked_name: name.trim(), start_at: toISO(date, s), end_at: toISO(date, e), user_id: isOM && other ? null : me })
    setBusy(false)
    if (error) return setError(errMsg(error))
    onBooked()
  }
  return <Modal onClose={onClose}>
    <h2 className="mb-3 text-lg font-semibold">{tr('w.deskTitle', { label: cell.label ?? '' })} <span className="text-sm font-normal text-slate-500">· {date}</span></h2>
    <div className="mb-4"><div className="mb-1 text-xs text-slate-500">{tr('w.bookingsThatDay')}</div>
      {bookings.length === 0 ? <p className="text-sm text-slate-500">{tr('w.noneThatDay')}</p> : <ul className="space-y-1.5 text-sm">{bookings.map(b => <li key={b.id} className="flex items-center justify-between gap-2 rounded-lg bg-red-50 px-3 py-1.5">
        <span><b>{b.booked_name}</b> · {hhmm(b.start_at)}–{hhmm(effEnd(b))}</span>
        {(isOM || b.user_id === me) && effEnd(b) > new Date().toISOString() && <button className="btn" onClick={() => onRelease(b.id)}>{b.start_at > new Date().toISOString() ? tr('w.cancel') : tr('w.release')}</button>}</li>)}</ul>}</div>
    <form onSubmit={submit} className="space-y-3 border-t pt-4">
      <label className="block text-xs text-slate-500">{tr('w.yourName')}<input className="input mt-1" value={name} onChange={ev => setName(ev.target.value)} /></label>
      {isOM && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={other} onChange={ev => setOther(ev.target.checked)} />{tr('w.forOther')}</label>}
      <div className="flex gap-3"><label className="flex-1 text-xs text-slate-500">{tr('w.from')}<input className="input mt-1" type="time" step={900} value={s} onChange={ev => setS(ev.target.value)} /></label>
        <label className="flex-1 text-xs text-slate-500">{tr('w.to')}<input className="input mt-1" type="time" step={900} value={e} onChange={ev => setE(ev.target.value)} /></label></div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>{tr('c.cancel')}</button><button className="btn-primary" disabled={busy}>{tr('w.book')}</button></div>
    </form></Modal>
}
