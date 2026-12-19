import { useCallback, useEffect, useRef, useState, FormEvent } from 'react'
import { DoorOpen, Leaf, MousePointer2, Eraser, Plus, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { tr } from '../../i18n'
import { Site, Space, Cell, Kind } from './desks'

type Tool = 'select' | Kind | 'erase'
const TOOLS: { id: Tool; key: string; cls: string }[] = [
  { id: 'select', key: 'p.toolSelect', cls: '' }, { id: 'desk', key: 'p.toolDesk', cls: 'bg-emerald-500' }, { id: 'wall', key: 'p.toolWall', cls: 'bg-slate-700' },
  { id: 'door', key: 'p.toolDoor', cls: 'bg-amber-200' }, { id: 'room', key: 'p.toolRoom', cls: 'bg-sky-200' }, { id: 'plant', key: 'p.toolPlant', cls: 'bg-green-200' }, { id: 'erase', key: 'p.toolErase', cls: '' }]
const CELL_STYLE: Record<Kind, string> = { desk: 'bg-emerald-500 text-white', wall: 'bg-slate-700', door: 'bg-amber-200 text-amber-800', room: 'bg-sky-100 text-sky-700', plant: 'bg-green-100 text-green-700' }

// Espace réservé à l'Office Manager : créer des sites, des espaces, et dessiner le plan en carrés.
export default function DeskAdminPage() {
  const [sites, setSites] = useState<Site[]>([]); const [spaces, setSpaces] = useState<Space[]>([]); const [cells, setCells] = useState<Cell[]>([])
  const [siteId, setSiteId] = useState(''); const [spaceId, setSpaceId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [siteName, setSiteName] = useState(''); const [spaceName, setSpaceName] = useState('')
  const [tool, setTool] = useState<Tool>('desk'); const [prefix, setPrefix] = useState('A'); const [sel, setSel] = useState<Cell | null>(null); const [selLabel, setSelLabel] = useState('')
  const [dim, setDim] = useState({ cols: 12, rows: 8 }); const painting = useRef(false); const pending = useRef(new Map<string, { x: number; y: number }>())

  const space = spaces.find(s => s.id === spaceId)
  const fail = (e: { message: string } | null) => { if (e) setError(e.message); return !!e }

  const loadAll = useCallback(async (keepSite?: string, keepSpace?: string) => {
    const [a, b] = await Promise.all([supabase.from('desk_sites').select('*').order('name'), supabase.from('desk_spaces').select('*').order('name')])
    if (fail(a.error) || fail(b.error)) return
    const ss = (a.data ?? []) as Site[], sp = (b.data ?? []) as Space[]; setSites(ss); setSpaces(sp)
    const sid = ss.find(s => s.id === keepSite)?.id ?? ss[0]?.id ?? ''; setSiteId(sid)
    setSpaceId(sp.find(s => s.id === keepSpace && s.site_id === sid)?.id ?? sp.find(s => s.site_id === sid)?.id ?? '')
  }, [])
  useEffect(() => { loadAll() }, [loadAll])
  const loadCells = useCallback(async () => {
    if (!spaceId) return setCells([])
    const c = await supabase.from('desk_cells').select('*').eq('space_id', spaceId); if (!fail(c.error)) setCells((c.data ?? []) as Cell[])
  }, [spaceId])
  useEffect(() => { loadCells(); setSel(null) }, [loadCells])
  useEffect(() => { if (space) setDim({ cols: space.cols, rows: space.rows }) }, [space?.id, space?.cols, space?.rows])

  async function addSite(e: FormEvent) { e.preventDefault(); setError(null)
    const { data, error } = await supabase.from('desk_sites').insert({ name: siteName.trim() }).select().single()
    if (!fail(error)) { setSiteName(''); loadAll(data!.id) } }
  async function addSpace(e: FormEvent) { e.preventDefault(); setError(null)
    const { data, error } = await supabase.from('desk_spaces').insert({ site_id: siteId, name: spaceName.trim() }).select().single()
    if (!fail(error)) { setSpaceName(''); loadAll(siteId, data!.id) } }
  async function rename(table: 'desk_sites' | 'desk_spaces', id: string, cur: string) {
    const n = window.prompt(tr('p.rename'), cur); if (!n || n.trim().length < 2) return
    if (!fail((await supabase.from(table).update({ name: n.trim() }).eq('id', id)).error)) loadAll(siteId, spaceId) }
  async function del(table: 'desk_sites' | 'desk_spaces', id: string, q: string) {
    if (!window.confirm(tr(q))) return
    if (!fail((await supabase.from(table).delete().eq('id', id)).error)) loadAll() }

  // Réservations à venir sur des postes qu'on s'apprête à retirer ?
  async function confirmLoss(deskIds: string[]) {
    if (!deskIds.length) return true
    const { count } = await supabase.from('desk_bookings').select('id', { count: 'exact', head: true }).in('desk_id', deskIds).gt('end_at', new Date().toISOString())
    return !count || window.confirm(tr('p.confirmCells'))
  }
  async function resize() {
    if (!space) return; const cols = Math.min(40, Math.max(4, dim.cols)), rows = Math.min(40, Math.max(4, dim.rows))
    const out = cells.filter(c => c.x >= cols || c.y >= rows)
    if (out.length && !(window.confirm(tr('p.confirmResize')) && await confirmLoss(out.filter(c => c.kind === 'desk').map(c => c.id)))) return
    if (out.length && fail((await supabase.from('desk_cells').delete().in('id', out.map(c => c.id))).error)) return
    if (!fail((await supabase.from('desk_spaces').update({ cols, rows }).eq('id', space.id)).error)) { await loadAll(siteId, space.id); loadCells() }
  }

  // Dessin : on collecte les carrés touchés pendant le glissé, puis on enregistre d'un coup.
  const at = (x: number, y: number) => cells.find(c => c.x === x && c.y === y)
  function touch(x: number, y: number) {
    if (tool === 'select') { const c = at(x, y) ?? null; setSel(c); setSelLabel(c?.label ?? ''); return }
    const k = `${x},${y}`; if (pending.current.has(k)) return
    pending.current.set(k, { x, y })
    setCells(cs => tool === 'erase' ? cs.filter(c => !(c.x === x && c.y === y)) : [...cs.filter(c => !(c.x === x && c.y === y)), { id: `tmp-${k}`, space_id: spaceId, x, y, kind: tool as Kind, label: null }])
  }
  async function flush() {
    painting.current = false; const pts = [...pending.current.values()]; pending.current.clear(); if (!pts.length || !spaceId) return
    const before = pts.map(p => at(p.x, p.y)).filter(Boolean) as Cell[]   // état avant dessin (cells est déjà modifié : on relit la base)
    const { data: old } = await supabase.from('desk_cells').select('*').eq('space_id', spaceId)
    const existing = (old ?? []) as Cell[]; void before
    const hit = pts.map(p => existing.find(c => c.x === p.x && c.y === p.y)).filter(Boolean) as Cell[]
    const lost = hit.filter(c => c.kind === 'desk' && (tool === 'erase' || tool !== 'desk')).map(c => c.id)
    if (!(await confirmLoss(lost))) return loadCells()
    if (tool === 'erase') { if (hit.length) fail((await supabase.from('desk_cells').delete().in('id', hit.map(c => c.id))).error); return loadCells() }
    const nums = existing.filter(c => c.kind === 'desk' && c.label?.startsWith(prefix)).map(c => parseInt(c.label!.slice(prefix.length), 10)).filter(n => !isNaN(n))
    let next = (nums.length ? Math.max(...nums) : 0) + 1
    const rows = pts.map(p => {
      const ex = existing.find(c => c.x === p.x && c.y === p.y)
      const label = tool === 'desk' ? (ex?.kind === 'desk' ? ex.label : `${prefix}${next++}`) : (ex?.kind === tool ? ex.label : null)
      return { space_id: spaceId, x: p.x, y: p.y, kind: tool, label }
    })
    fail((await supabase.from('desk_cells').upsert(rows, { onConflict: 'space_id,x,y' })).error); loadCells()
  }
  async function saveLabel() {
    if (!sel || sel.id.startsWith('tmp')) return
    if (!fail((await supabase.from('desk_cells').update({ label: selLabel.trim() || null }).eq('id', sel.id)).error)) { setCells(cs => cs.map(c => c.id === sel.id ? { ...c, label: selLabel.trim() || null } : c)); setSel(null) }
  }

  const deskCount = cells.filter(c => c.kind === 'desk').length
  const spacesOfSite = spaces.filter(s => s.site_id === siteId)
  return <div className="space-y-4" onPointerUp={() => painting.current && flush()}>
    {error && <p className="text-sm text-red-600">{error}</p>}
    <div className="grid gap-4 md:grid-cols-2">
      <section className="card space-y-3 p-4"><h2 className="font-medium">{tr('p.sites')}</h2>
        {sites.length === 0 && <p className="text-sm text-slate-500">{tr('p.noSite')}</p>}
        <div className="flex flex-wrap gap-2">{sites.map(s => <span key={s.id} className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm ${s.id === siteId ? 'border-brand bg-brand-50 text-brand-700' : 'border-black/10'}`}>
          <button onClick={() => { setSiteId(s.id); setSpaceId(spaces.find(x => x.site_id === s.id)?.id ?? '') }}>{s.name}</button>
          {s.id === siteId && <><button className="text-xs text-slate-500 hover:underline" onClick={() => rename('desk_sites', s.id, s.name)}>✎</button>
            <button className="text-red-500" aria-label={tr('p.delete')} onClick={() => del('desk_sites', s.id, 'p.confirmSite')}><Trash2 size={13} /></button></>}</span>)}</div>
        <form onSubmit={addSite} className="flex gap-2"><input className="input" placeholder={tr('p.siteName')} value={siteName} onChange={e => setSiteName(e.target.value)} /><button className="btn-primary whitespace-nowrap" disabled={siteName.trim().length < 2}><Plus size={14} className="inline" /> {tr('p.addSite')}</button></form></section>
      <section className="card space-y-3 p-4"><h2 className="font-medium">{tr('p.spaces')}</h2>
        {siteId && spacesOfSite.length === 0 && <p className="text-sm text-slate-500">{tr('p.noSpace')}</p>}
        <div className="flex flex-wrap gap-2">{spacesOfSite.map(s => <span key={s.id} className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm ${s.id === spaceId ? 'border-brand bg-brand-50 text-brand-700' : 'border-black/10'}`}>
          <button onClick={() => setSpaceId(s.id)}>{s.name}</button>
          {s.id === spaceId && <><button className="text-xs text-slate-500 hover:underline" onClick={() => rename('desk_spaces', s.id, s.name)}>✎</button>
            <button className="text-red-500" aria-label={tr('p.delete')} onClick={() => del('desk_spaces', s.id, 'p.confirmSpace')}><Trash2 size={13} /></button></>}</span>)}</div>
        {siteId && <form onSubmit={addSpace} className="flex gap-2"><input className="input" placeholder={tr('p.spaceName')} value={spaceName} onChange={e => setSpaceName(e.target.value)} /><button className="btn-primary whitespace-nowrap" disabled={spaceName.trim().length < 2}><Plus size={14} className="inline" /> {tr('p.addSpace')}</button></form>}</section>
    </div>

    {space && <section className="card space-y-4 p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="font-medium">{space.name}</h2><p className="text-xs text-slate-500">{tr('p.desksCount', { n: deskCount })} · {tr('p.help')}</p></div>
        <div className="flex items-end gap-2">
          <label className="text-xs text-slate-500">{tr('p.cols')}<input className="input mt-1 w-20" type="number" min={4} max={40} value={dim.cols} onChange={e => setDim({ ...dim, cols: Number(e.target.value) })} /></label>
          <label className="text-xs text-slate-500">{tr('p.rows')}<input className="input mt-1 w-20" type="number" min={4} max={40} value={dim.rows} onChange={e => setDim({ ...dim, rows: Number(e.target.value) })} /></label>
          <button className="btn" onClick={resize}>{tr('p.resize')}</button></div></div>
      <div className="flex flex-wrap items-center gap-2">
        {TOOLS.map(x => <button key={x.id} onClick={() => { setTool(x.id); setSel(null) }} className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm ${tool === x.id ? 'border-brand bg-brand-50 font-medium text-brand-700' : 'border-black/10 bg-white'}`}>
          {x.id === 'select' ? <MousePointer2 size={14} /> : x.id === 'erase' ? <Eraser size={14} /> : <i className={`h-3.5 w-3.5 rounded ${x.cls}`} />}{tr(x.key)}</button>)}
        {tool === 'desk' && <label className="ml-2 flex items-center gap-1.5 text-xs text-slate-500">{tr('p.prefix')}<input className="input w-16" maxLength={4} value={prefix} onChange={e => setPrefix(e.target.value)} /></label>}</div>
      <div className="overflow-auto"><div className="mx-auto grid touch-none select-none gap-1" style={{ gridTemplateColumns: `repeat(${space.cols}, minmax(0, 1fr))`, maxWidth: space.cols * 72 }}>
        {Array.from({ length: space.rows * space.cols }).map((_, i) => {
          const x = i % space.cols, y = Math.floor(i / space.cols), c = at(x, y)
          return <div key={i} onPointerDown={e => { (e.target as HTMLElement).releasePointerCapture?.(e.pointerId); painting.current = true; touch(x, y) }} onPointerEnter={() => painting.current && touch(x, y)}
            className={`grid aspect-square cursor-pointer place-items-center overflow-hidden rounded text-[10px] font-semibold ${c ? CELL_STYLE[c.kind] : 'border border-dashed border-slate-200 bg-white hover:bg-brand-50'} ${sel && c && sel.id === c.id ? 'ring-2 ring-brand ring-offset-1' : ''}`}>
            {c?.kind === 'door' ? <DoorOpen size={13} /> : c?.kind === 'plant' ? <Leaf size={13} /> : c && c.kind !== 'wall' ? <span className="truncate px-0.5">{c.label}</span> : null}</div>
        })}</div></div>
      {sel && <div className="flex flex-wrap items-end gap-2 rounded-xl bg-slate-50 p-3"><div className="text-sm font-medium">{tr('p.selected')} ({sel.x + 1}, {sel.y + 1})</div>
        <label className="text-xs text-slate-500">{tr('p.label')}<input className="input mt-1 w-40" value={selLabel} onChange={e => setSelLabel(e.target.value)} /></label>
        <button className="btn-primary" onClick={saveLabel}>{tr('p.save')}</button></div>}
    </section>}
  </div>
}
