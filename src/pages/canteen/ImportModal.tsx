import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthContext'
import Modal from '../../components/Modal'
import { tr } from '../../i18n'
import { CATS, Caterer, addDays, catLabel } from './shared'

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
interface Row { key: number; include: boolean; date: string; name: string; category: string; price: string; description: string }
const mondayOf = (d: string) => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7))

// Phone photos are big: shrink to 1600 px JPEG before upload (also keeps the AI request small).
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return await new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.85))
}

async function errorCode(error: any): Promise<string> {
  try { const body = await error?.context?.json?.(); return body?.error ?? 'unknown' } catch { return 'unknown' }
}

export default function ImportModal({ caterers, defaultDate, onClose, onDone }: { caterers: Caterer[]; defaultDate: string; onClose: () => void; onDone: (firstDate: string) => void }) {
  const { session } = useAuth()
  const active = caterers.filter(c => c.is_active)
  const [caterer, setCaterer] = useState(active[0]?.id ?? ''); const [file, setFile] = useState<File | null>(null); const [week, setWeek] = useState(mondayOf(defaultDate))
  const [stage, setStage] = useState<'form' | 'busy' | 'review'>('form'); const [rows, setRows] = useState<Row[]>([]); const [notes, setNotes] = useState('')
  const [path, setPath] = useState(''); const [raw, setRaw] = useState<unknown>(null); const [error, setError] = useState<string | null>(null)

  async function analyze() {
    setError(null)
    if (!caterer || !file) return setError(tr('k.import.pick'))
    setStage('busy')
    let blob: Blob
    try { blob = await shrink(file) } catch { setStage('form'); return setError(tr('k.import.errImage')) }
    const p = `${session!.user.id}/${Date.now()}.jpg`
    const up = await supabase.storage.from('canteen-menus').upload(p, blob, { contentType: 'image/jpeg' })
    if (up.error) { setStage('form'); return setError(up.error.message) }
    const { data, error } = await supabase.functions.invoke('import-menu', { body: { storage_path: p } })
    if (error) {
      const code = await errorCode(error); setStage('form')
      return setError(code === 'missing_api_key' ? tr('k.import.errKey') : code === 'forbidden' ? tr('k.import.forbidden') : tr('k.import.errAi'))
    }
    setPath(p); setRaw(data); setNotes(data?.notes ?? '')
    setRows((data?.items ?? []).map((it: any, i: number): Row => {
      const idx = WEEKDAYS.indexOf(it.weekday)
      return { key: i, include: true, date: it.date ?? (idx >= 0 ? addDays(week, idx) : defaultDate), name: it.name, category: it.category, price: it.price_xof == null ? '' : String(it.price_xof), description: it.description ?? '' }
    }))
    setStage('review')
  }

  const chosen = rows.filter(r => r.include)
  const upd = (key: number, patch: Partial<Row>) => setRows(rows.map(r => (r.key === key ? { ...r, ...patch } : r)))
  const valid = (r: Row) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.name.trim().length > 0 && r.name.trim().length <= 160 && r.price !== '' && Number.isInteger(Number(r.price)) && Number(r.price) >= 0

  async function save() {
    setError(null)
    if (chosen.length === 0 || !chosen.every(valid)) return setError(tr('k.import.errRows'))
    setStage('busy')
    const menuIds = new Map<string, string>()
    for (const d of [...new Set(chosen.map(r => r.date))]) {
      const m = await supabase.from('canteen_menus').upsert({ menu_date: d }, { onConflict: 'menu_date' }).select('id').single()
      if (m.error) { setStage('review'); return setError(m.error.message) }
      menuIds.set(d, m.data.id)
    }
    const ins = await supabase.from('canteen_menu_items').insert(chosen.map(r => ({ menu_id: menuIds.get(r.date), caterer_id: caterer, name: r.name.trim(), price_xof: Number(r.price),
      category: r.category, description: r.description.trim() || null, is_available: true, source: 'ai' })))
    if (ins.error) { setStage('review'); return setError(ins.error.message) }
    await supabase.from('canteen_menu_imports').insert({ caterer_id: caterer, storage_path: path, raw_result: raw ?? {}, items_saved: chosen.length })
    onDone([...menuIds.keys()].sort()[0])
  }

  return <Modal onClose={stage === 'busy' ? () => {} : onClose} wide>
    <h2 className="mb-1 text-lg font-semibold tracking-tight">{tr('k.import.title')}</h2>
    {stage === 'busy' && <p className="py-10 text-center text-slate-500">{tr('k.import.analyzing')}</p>}
    {stage === 'form' && <div className="space-y-3">
      <p className="text-sm text-slate-500">{tr('k.import.hint')}</p>
      <label className="block text-sm text-slate-600">{tr('k.caterer')}<select className="input mt-1" value={caterer} onChange={e => setCaterer(e.target.value)}>{active.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="block text-sm text-slate-600">{tr('k.import.photo')}<input type="file" accept="image/*" className="input mt-1" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
      <label className="block text-sm text-slate-600">{tr('k.import.week')}<input type="date" className="input mt-1 w-44" value={week} onChange={e => e.target.value && setWeek(mondayOf(e.target.value))} /></label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>{tr('c.cancel')}</button><button className="btn-primary" onClick={analyze}>{tr('k.import.analyze')}</button></div></div>}
    {stage === 'review' && <div className="space-y-3">
      <p className="text-sm font-medium">{tr('k.import.review')}</p>
      {rows.length === 0 ? <p className="text-sm text-slate-500">{tr('k.import.noItems')}</p> :
        <div className="max-h-[55vh] overflow-auto rounded-xl border border-black/5"><table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-2" /><th>{tr('k.date')}</th><th>{tr('k.itemName')}</th><th>{tr('k.category')}</th><th>{tr('k.price')}</th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.key} className={`border-t border-black/5 ${r.include ? '' : 'opacity-40'}`}>
            <td className="p-2"><input type="checkbox" checked={r.include} onChange={e => upd(r.key, { include: e.target.checked })} /></td>
            <td><input type="date" className="input py-1" value={r.date} onChange={e => upd(r.key, { date: e.target.value })} /></td>
            <td><input className="input py-1" maxLength={160} value={r.name} onChange={e => upd(r.key, { name: e.target.value })} /></td>
            <td><select className="input py-1" value={r.category} onChange={e => upd(r.key, { category: e.target.value })}>{CATS.map(c => <option key={c} value={c}>{catLabel(c)}</option>)}</select></td>
            <td><input type="number" min={0} className={`input w-28 py-1 ${r.include && r.price === '' ? 'border-red-400' : ''}`} placeholder={r.price === '' ? tr('k.import.priceMissing') : ''} value={r.price} onChange={e => upd(r.key, { price: e.target.value })} /></td></tr>)}</tbody></table></div>}
      {notes && <p className="text-xs text-slate-500"><b>{tr('k.import.notes')} :</b> {notes}</p>}
      <p className="text-xs text-slate-400">{tr('k.import.warn')}</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>{tr('c.cancel')}</button>
        <button className="btn-primary" disabled={chosen.length === 0} onClick={save}>{tr('k.import.save', { n: chosen.length })}</button></div></div>}
  </Modal>
}
