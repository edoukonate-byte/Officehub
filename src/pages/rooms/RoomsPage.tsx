import { useCallback, useEffect, useMemo, useState, FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { supabase, OFFICE_TZ } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthContext'
import Modal from '../../components/Modal'
import { tr, locale } from '../../i18n'

interface Room { id: string; name: string; capacity: number; equipment: string[]; is_active: boolean }
interface Booking { id: string; room_id: string; booked_by: string; created_by: string; title: string; starts_at: string; ends_at: string; status: string; is_event: boolean; profiles?: { full_name: string } | null }
interface Col { key: string; label: string; sub?: string; date: string; roomId: string; isToday?: boolean; match: (b: Booking) => boolean }
type View = 'day' | 'week' | 'month'
interface ModalState { booking: Booking | null; room_id?: string; date?: string; start?: string }

// ---- Time helpers. Office time == UTC (Africa/Dakar has no DST); change `toIso` if the office timezone changes.
const H0 = 7, H1 = 20, HH = 52                      // visible hours and pixel height per hour
const pad = (n: number) => String(n).padStart(2, '0')
const toIso = (d: string, tm: string) => `${d}T${tm}:00+00:00`
const parse = (s: string) => new Date(s + 'T00:00:00Z')
const fmtD = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (s: string, n: number) => fmtD(new Date(parse(s).getTime() + n * 86400000))
const weekStart = (s: string) => addDays(s, -((parse(s).getUTCDay() + 6) % 7))   // Monday
const monthStart = (s: string) => s.slice(0, 7) + '-01'
const addMonths = (s: string, n: number) => { const d = parse(monthStart(s)); d.setUTCMonth(d.getUTCMonth() + n); return fmtD(d) }
const todayStr = () => new Intl.DateTimeFormat('en-CA', { timeZone: OFFICE_TZ }).format(new Date())
const timeOf = (iso: string) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: OFFICE_TZ, hourCycle: 'h23' }).format(new Date(iso))
const dateOf = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: OFFICE_TZ }).format(new Date(iso))
const minutesOf = (iso: string) => { const [h, m] = timeOf(iso).split(':').map(Number); return h * 60 + m }
const hhmm = (mins: number) => `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale(), { ...o, timeZone: 'UTC' }).format(parse(d))

export default function RoomsPage() {
  const { role, session } = useAuth(); const isOM = role === 'office_manager'; const userId = session!.user.id
  const [view, setView] = useState<View>('day'); const [date, setDate] = useState(todayStr()); const [roomSel, setRoomSel] = useState('all')
  const [rooms, setRooms] = useState<Room[]>([]); const [bookings, setBookings] = useState<Booking[]>([]); const [mine, setMine] = useState<Booking[]>([])
  const [people, setPeople] = useState<{ id: string; full_name: string }[]>([])
  const [error, setError] = useState<string | null>(null); const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<ModalState | null>(null); const [roomForm, setRoomForm] = useState<Room | 'new' | null>(null)

  const [from, to] = useMemo<[string, string]>(() => {
    if (view === 'day') return [date, addDays(date, 1)]
    if (view === 'week') { const s = weekStart(date); return [s, addDays(s, 7)] }
    const s = weekStart(monthStart(date)); return [s, addDays(s, 42)]
  }, [view, date])

  const load = useCallback(async () => {
    setError(null)
    const r = await supabase.from('rooms').select('*').order('name')
    const b = await supabase.from('room_bookings').select('*, profiles!room_bookings_booked_by_fkey(full_name)')
      .eq('status', 'confirmed').gte('starts_at', toIso(from, '00:00')).lt('starts_at', toIso(to, '00:00')).order('starts_at')
    const m = await supabase.from('room_bookings').select('*').eq('booked_by', userId).eq('status', 'confirmed').gte('ends_at', new Date().toISOString()).order('starts_at').limit(20)
    const failed = r.error || b.error || m.error; if (failed) setError(failed.message)
    setRooms((r.data ?? []) as Room[]); setBookings((b.data ?? []) as Booking[]); setMine((m.data ?? []) as Booking[])
    if (isOM) { const p = await supabase.from('profiles').select('id, full_name').eq('is_active', true).order('full_name'); setPeople(p.data ?? []) }
    setLoading(false)
  }, [from, to, userId, isOM])
  useEffect(() => { load() }, [load])

  const activeRooms = rooms.filter(r => r.is_active)
  const weekRoom = roomSel === 'all' ? (activeRooms[0]?.id ?? '') : roomSel
  const today = todayStr()
  const roomName = (id: string) => rooms.find(r => r.id === id)?.name ?? '—'
  const canOpen = (b: Booking) => isOM || b.booked_by === userId

  // occupancy (08:00–18:00) for one room on the selected day, shown to the Office Manager
  const occupancy = (roomId: string) => {
    const mins = bookings.filter(b => b.room_id === roomId && dateOf(b.starts_at) === date)
      .reduce((s, b) => s + Math.max(0, Math.min(minutesOf(b.ends_at), 1080) - Math.max(minutesOf(b.starts_at), 480)), 0)
    return Math.round(mins / 6)
  }

  const cols: Col[] = view === 'day'
    ? activeRooms.map(r => ({ key: r.id, label: r.name, sub: tr('r.seats', { n: r.capacity }) + (isOM ? ` · ${occupancy(r.id)}%` : ''), date, roomId: r.id, match: b => b.room_id === r.id && dateOf(b.starts_at) === date }))
    : Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i); return { key: d, label: fmt(d, { weekday: 'short', day: 'numeric' }), date: d, roomId: weekRoom, isToday: d === today, match: (b: Booking) => b.room_id === weekRoom && dateOf(b.starts_at) === d } })

  const step = (dir: number) => setDate(view === 'day' ? addDays(date, dir) : view === 'week' ? addDays(date, 7 * dir) : addMonths(date, dir))
  const heading = view === 'day' ? fmt(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : view === 'week' ? `${fmt(from, { day: 'numeric', month: 'short' })} – ${fmt(addDays(from, 6), { day: 'numeric', month: 'short', year: 'numeric' })}`
    : fmt(date, { month: 'long', year: 'numeric' })

  async function cancel(b: Booking) {
    const { error } = await supabase.from('room_bookings').update({ status: 'cancelled' }).eq('id', b.id)
    if (error) setError(error.message); else load()
  }
  const openSlot = (c: Col, mins: number) => setModal({ booking: null, room_id: c.roomId, date: c.date, start: hhmm(mins) })
  const label = (b: Booking) => canOpen(b) ? b.title : tr('r.booked')

  return <div className="mx-auto max-w-6xl space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold tracking-tight">{tr('r.title')}</h1>
      <button className="btn-primary flex items-center gap-1" onClick={() => setModal({ booking: null, date, room_id: weekRoom || activeRooms[0]?.id })}><Plus size={15} />{tr('r.book')}</button>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <div className="seg">{(['day', 'week', 'month'] as View[]).map(v => <button key={v} className={`seg-btn ${v === view ? 'seg-btn-on' : ''}`} onClick={() => setView(v)}>{tr('r.' + v)}</button>)}</div>
      <div className="flex items-center gap-1">
        <button className="btn px-2" aria-label={tr('r.prev')} onClick={() => step(-1)}><ChevronLeft size={16} /></button>
        <button className="btn" onClick={() => setDate(today)}>{tr('r.today')}</button>
        <button className="btn px-2" aria-label={tr('r.next')} onClick={() => step(1)}><ChevronRight size={16} /></button>
      </div>
      <div className="text-sm font-medium capitalize">{heading}</div>
      {view !== 'day' && <select className="input ml-auto w-48" value={view === 'week' ? weekRoom : roomSel} onChange={e => setRoomSel(e.target.value)}>
        {view === 'month' && <option value="all">{tr('r.allRooms')}</option>}{activeRooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select>}
    </div>
    {error && <p className="text-sm text-red-600">{error}</p>}
    {loading ? <p className="text-slate-500">{tr('c.loading')}</p> : activeRooms.length === 0 ? <p className="text-slate-500">{tr('r.noRooms')}</p> :
      view === 'month'
        ? <MonthGrid from={from} month={date.slice(0, 7)} today={today} bookings={bookings.filter(b => roomSel === 'all' || b.room_id === roomSel)} label={label} onDay={d => { setDate(d); setView('day') }} />
        : <TimeGrid cols={cols} bookings={bookings} userId={userId} canOpen={canOpen} label={label} showPerson={isOM} onSlot={openSlot} onOpen={b => setModal({ booking: b })} />}
    {!loading && activeRooms.length > 0 && view !== 'month' && <p className="text-xs text-slate-400">{tr('r.hint')}</p>}

    {isOM && <div><div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-medium">{tr('r.rooms')}</h2><button className="btn" onClick={() => setRoomForm('new')}>{tr('r.addRoom')}</button></div>
      <div className="flex flex-wrap gap-2">{rooms.map(r => <button key={r.id} className="card px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => setRoomForm(r)}>
        <div className="font-medium">{r.name}{!r.is_active && <span className="ml-2 text-xs text-slate-400">{tr('r.inactive')}</span>}</div>
        <div className="text-xs text-slate-500">{tr('r.seats', { n: r.capacity })}{r.equipment.length ? ' · ' + r.equipment.join(', ') : ''}</div></button>)}</div></div>}

    <div><h2 className="mb-2 text-sm font-medium">{tr('r.mine')}</h2>
      <ul className="space-y-1 text-sm">{mine.map(b => <li key={b.id} className="card flex items-center justify-between px-3 py-2">
        <span>{fmt(dateOf(b.starts_at), { weekday: 'short', day: 'numeric', month: 'short' })} · {timeOf(b.starts_at)}–{timeOf(b.ends_at)} · {roomName(b.room_id)} · {b.title}</span>
        <span className="space-x-3 text-xs"><button className="text-brand underline" onClick={() => setModal({ booking: b })}>{tr('r.edit2')}</button><button className="text-red-600 underline" onClick={() => cancel(b)}>{tr('c.cancel')}</button></span></li>)}
        {mine.length === 0 && <li className="text-slate-400">{tr('c.empty')}</li>}</ul></div>

    {modal && <BookingModal rooms={activeRooms} init={modal} userId={userId} isOM={isOM} people={people} onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />}
    {roomForm && <RoomModal room={roomForm === 'new' ? null : roomForm} onClose={() => setRoomForm(null)} onDone={() => { setRoomForm(null); load() }} />}
  </div>
}

function TimeGrid({ cols, bookings, userId, canOpen, label, showPerson, onSlot, onOpen }: { cols: Col[]; bookings: Booking[]; userId: string; canOpen: (b: Booking) => boolean; label: (b: Booking) => string; showPerson: boolean; onSlot: (c: Col, mins: number) => void; onOpen: (b: Booking) => void }) {
  const hours = Array.from({ length: H1 - H0 }, (_, i) => H0 + i)
  return <div className="card overflow-auto"><div className="flex" style={{ minWidth: 80 + cols.length * 130 }}>
    <div className="w-14 shrink-0 border-r border-black/5"><div className="h-12" />
      {hours.map((h, i) => <div key={h} style={{ height: HH }} className="relative"><span className={`absolute right-2 text-[11px] text-slate-400 ${i === 0 ? 'top-0' : '-top-2'}`}>{pad(h)}:00</span></div>)}</div>
    {cols.map(c => <div key={c.key} className="min-w-[130px] flex-1 border-r border-black/5 last:border-r-0">
      <div className="h-12 border-b border-black/5 px-2 py-1.5 text-center"><div className={`text-sm font-medium ${c.isToday ? 'text-brand' : ''}`}>{c.label}</div>{c.sub && <div className="text-[11px] text-slate-400">{c.sub}</div>}</div>
      <div className="relative cursor-pointer" style={{ height: (H1 - H0) * HH }} onClick={e => { const r = e.currentTarget.getBoundingClientRect(); onSlot(c, H0 * 60 + Math.floor(((e.clientY - r.top) / HH) * 2) * 30) }}>
        {hours.map(h => <div key={h} style={{ height: HH }} className="border-b border-slate-100 hover:bg-brand-50/40" />)}
        {bookings.filter(c.match).map(b => {
          const s = Math.max(minutesOf(b.starts_at), H0 * 60), e = Math.min(minutesOf(b.ends_at) || 24 * 60, H1 * 60); if (e <= s) return null
          const mine = b.booked_by === userId
          return <button key={b.id} disabled={!canOpen(b)} onClick={ev => { ev.stopPropagation(); onOpen(b) }}
            style={{ top: ((s - H0 * 60) / 60) * HH + 1, height: ((e - s) / 60) * HH - 2 }}
            className={`absolute inset-x-1 overflow-hidden rounded-lg border-l-4 px-2 py-1 text-left text-xs ${mine ? 'border-brand bg-brand-100 text-brand-700' : canOpen(b) ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-300 bg-slate-100 text-slate-500'}`}>
            <div className="truncate font-medium">{label(b)}</div>
            <div className="truncate opacity-80">{timeOf(b.starts_at)}–{timeOf(b.ends_at)}{showPerson && b.profiles?.full_name ? ` · ${b.profiles.full_name}` : ''}</div></button>
        })}
      </div></div>)}
  </div></div>
}

function MonthGrid({ from, month, today, bookings, label, onDay }: { from: string; month: string; today: string; bookings: Booking[]; label: (b: Booking) => string; onDay: (d: string) => void }) {
  const days = Array.from({ length: 42 }, (_, i) => addDays(from, i))
  return <div className="card overflow-hidden"><div className="grid grid-cols-7 border-b border-black/5 bg-slate-50/60 text-center text-xs text-slate-500">
    {Array.from({ length: 7 }, (_, i) => <div key={i} className="py-2 capitalize">{fmt(addDays('2024-01-01', i), { weekday: 'short' })}</div>)}</div>
    <div className="grid grid-cols-7">{days.map(d => { const list = bookings.filter(b => dateOf(b.starts_at) === d); const inMonth = d.slice(0, 7) === month
      return <button key={d} onClick={() => onDay(d)} className={`min-h-[92px] border-b border-r border-black/5 p-1.5 text-left align-top hover:bg-brand-50/50 ${inMonth ? '' : 'bg-slate-50/50 text-slate-400'}`}>
        <span className={`inline-grid h-6 w-6 place-items-center rounded-full text-xs ${d === today ? 'bg-brand font-medium text-white' : ''}`}>{Number(d.slice(8))}</span>
        <div className="mt-1 space-y-0.5">{list.slice(0, 3).map(b => <div key={b.id} className="truncate rounded bg-brand-100 px-1 text-[11px] text-brand-700">{timeOf(b.starts_at)} {label(b)}</div>)}
          {list.length > 3 && <div className="px-1 text-[11px] text-slate-500">{tr('r.more', { n: list.length - 3 })}</div>}</div></button> })}</div></div>
}

function BookingModal({ rooms, init, userId, isOM, people, onClose, onDone }: { rooms: Room[]; init: ModalState; userId: string; isOM: boolean; people: { id: string; full_name: string }[]; onClose: () => void; onDone: () => void }) {
  const b = init.booking
  const start0 = b ? timeOf(b.starts_at) : init.start ?? '09:00'
  const end0 = b ? timeOf(b.ends_at) : hhmm(Math.min(Number(start0.slice(0, 2)) * 60 + Number(start0.slice(3)) + 60, 23 * 60 + 59))
  const [f, setF] = useState({ room_id: b?.room_id ?? init.room_id ?? rooms[0]?.id ?? '', title: b?.title ?? '', date: b ? dateOf(b.starts_at) : init.date ?? todayStr(),
    start: start0, end: end0, is_event: b?.is_event ?? false, booked_by: b?.booked_by ?? userId })
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null)
    if (!f.room_id) return setError(tr('r.errRoom'))
    if (f.title.trim().length < 2) return setError(tr('r.errTitle'))
    if (f.end <= f.start) return setError(tr('r.errTime'))
    setBusy(true)
    const base = { room_id: f.room_id, title: f.title.trim(), starts_at: toIso(f.date, f.start), ends_at: toIso(f.date, f.end) }
    const res = b
      ? await supabase.from('room_bookings').update(isOM ? { ...base, is_event: f.is_event, booked_by: f.booked_by } : base).eq('id', b.id)
      : await supabase.from('room_bookings').insert({ ...base, booked_by: isOM ? f.booked_by : userId, created_by: userId, is_event: isOM && f.is_event })
    setBusy(false)
    if (res.error) return setError(res.error.code === '23P01' ? tr('r.errOverlap') : res.error.message)
    onDone()
  }
  async function cancelIt() {
    if (!b) return; setBusy(true)
    const { error } = await supabase.from('room_bookings').update({ status: 'cancelled' }).eq('id', b.id)
    setBusy(false); if (error) setError(error.message); else onDone()
  }
  return <Modal onClose={onClose}><form onSubmit={submit} className="space-y-3">
    <h2 className="text-lg font-semibold tracking-tight">{b ? tr('r.edit') : tr('r.book')}</h2>
    <select className="input" value={f.room_id} onChange={e => setF({ ...f, room_id: e.target.value })}>{rooms.map(r => <option key={r.id} value={r.id}>{r.name} ({r.capacity})</option>)}</select>
    <input className="input" placeholder={tr('c.title')} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
    <div className="flex gap-2"><input type="date" className="input" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} />
      <input type="time" className="input" value={f.start} onChange={e => setF({ ...f, start: e.target.value })} />
      <input type="time" className="input" value={f.end} onChange={e => setF({ ...f, end: e.target.value })} /></div>
    {isOM && <><label className="block text-sm text-slate-600">{tr('r.bookedFor')}<select className="input mt-1" value={f.booked_by} onChange={e => setF({ ...f, booked_by: e.target.value })}>{people.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select></label>
      <label className="text-sm"><input type="checkbox" checked={f.is_event} onChange={e => setF({ ...f, is_event: e.target.checked })} /> {tr('r.internalEvent')}</label></>}
    {error && <p className="text-sm text-red-600">{error}</p>}
    <div className="flex items-center justify-between">{b ? <button type="button" className="text-sm text-red-600 underline" onClick={cancelIt} disabled={busy}>{tr('r.cancelBooking')}</button> : <span />}
      <div className="flex gap-2"><button type="button" className="btn" onClick={onClose}>{tr('c.cancel')}</button><button className="btn-primary" disabled={busy}>{tr('c.save')}</button></div></div>
  </form></Modal>
}

function RoomModal({ room, onClose, onDone }: { room: Room | null; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: room?.name ?? '', capacity: room?.capacity ?? 6, equipment: (room?.equipment ?? []).join(', '), is_active: room?.is_active ?? true })
  const [error, setError] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!f.name.trim() || f.capacity < 1) return setError(tr('r.errRoomForm'))
    const payload = { name: f.name.trim(), capacity: f.capacity, equipment: f.equipment.split(',').map(s => s.trim()).filter(Boolean), is_active: f.is_active }
    const { error } = room ? await supabase.from('rooms').update(payload).eq('id', room.id) : await supabase.from('rooms').insert(payload)
    if (error) setError(error.message); else onDone()
  }
  return <Modal onClose={onClose}><form onSubmit={submit} className="space-y-3">
    <h2 className="text-lg font-semibold tracking-tight">{room ? tr('r.editRoom') : tr('r.addRoom')}</h2>
    <input className="input" placeholder={tr('r.name')} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
    <input type="number" min={1} className="input" aria-label={tr('r.capacity')} value={f.capacity} onChange={e => setF({ ...f, capacity: Number(e.target.value) })} />
    <input className="input" placeholder={tr('r.equipmentPh')} value={f.equipment} onChange={e => setF({ ...f, equipment: e.target.value })} />
    <label className="text-sm"><input type="checkbox" checked={f.is_active} onChange={e => setF({ ...f, is_active: e.target.checked })} /> {tr('r.active')}</label>
    {error && <p className="text-sm text-red-600">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>{tr('c.cancel')}</button><button className="btn-primary">{tr('c.save')}</button></div>
  </form></Modal>
}
