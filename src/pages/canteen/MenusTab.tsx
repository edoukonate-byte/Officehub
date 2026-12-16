import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Plus, ScanText } from 'lucide-react'
import { supabase, formatXOF } from '../../lib/supabase'
import Modal from '../../components/Modal'
import { tr } from '../../i18n'
import { CATS, Caterer, DayNav, Item, catLabel, todayStr } from './shared'
import ImportModal from './ImportModal'

export default function MenusTab() {
  const [date, setDate] = useState(todayStr()); const [caterers, setCaterers] = useState<Caterer[]>([]); const [items, setItems] = useState<Item[]>([])
  const [form, setForm] = useState<Item | 'new' | null>(null); const [importing, setImporting] = useState(false); const [error, setError] = useState<string | null>(null); const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    const [c, i] = await Promise.all([
      supabase.from('canteen_caterers').select('*').order('name'),
      supabase.from('canteen_menu_items').select('*, canteen_menus!inner(menu_date), canteen_caterers(name)').eq('canteen_menus.menu_date', date).order('created_at')])
    if (c.error || i.error) setError((c.error || i.error)!.message)
    setCaterers((c.data ?? []) as Caterer[]); setItems((i.data ?? []) as Item[]); setLoading(false)
  }, [date])
  useEffect(() => { setLoading(true); load() }, [load])

  async function remove(it: Item) {
    setError(null); const { error } = await supabase.from('canteen_menu_items').delete().eq('id', it.id)
    if (error) setError(error.code === '23503' ? tr('k.deleteBlocked') : error.message); else load()
  }
  const groups = [...items.reduce((m, it) => m.set(it.canteen_caterers?.name ?? '—', [...(m.get(it.canteen_caterers?.name ?? '—') ?? []), it]), new Map<string, Item[]>())]

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><DayNav date={date} onChange={setDate} />
      <div className="flex items-center gap-2">
        <button className="btn flex items-center gap-1" onClick={() => caterers.some(c => c.is_active) ? setImporting(true) : setError(tr('k.noCaterer'))}><ScanText size={15} />{tr('k.import.btn')}</button>
        <button className="btn-primary flex items-center gap-1" onClick={() => caterers.some(c => c.is_active) ? setForm('new') : setError(tr('k.noCaterer'))}><Plus size={15} />{tr('k.addItem')}</button></div></div>
    {error && <p className="text-sm text-red-600">{error}</p>}
    {loading ? <p className="text-slate-500">{tr('c.loading')}</p> : items.length === 0 ? <p className="text-slate-500">{tr('k.noMenu')}</p> :
      groups.map(([name, list]) => <section key={name} className="card p-3">
        <h3 className="mb-2 text-sm font-semibold text-slate-600">{name}</h3>
        <ul className="divide-y divide-black/5 text-sm">{list.map(it => <li key={it.id} className="flex items-center justify-between gap-3 py-2">
          <div className={it.is_available ? '' : 'text-slate-400'}><span className="font-medium">{it.name}</span> <span className="text-xs text-slate-400">· {catLabel(it.category)}{!it.is_available && ` · ${tr('k.unavailable')}`}</span>
            {it.description && <div className="text-xs text-slate-500">{it.description}</div>}</div>
          <div className="flex items-center gap-3 whitespace-nowrap"><span>{formatXOF(it.price_xof)}</span>
            <button className="text-xs text-brand underline" onClick={() => setForm(it)}>{tr('k.edit')}</button>
            <button className="text-xs text-red-600 underline" onClick={() => remove(it)}>{tr('k.delete')}</button></div></li>)}</ul></section>)}
    {importing && <ImportModal caterers={caterers} defaultDate={date} onClose={() => setImporting(false)} onDone={d => { setImporting(false); setDate(d); load() }} />}
    {form && <ItemModal item={form === 'new' ? null : form} date={date} caterers={caterers} onClose={() => setForm(null)} onDone={() => { setForm(null); load() }} />}
  </div>
}

function ItemModal({ item, date, caterers, onClose, onDone }: { item: Item | null; date: string; caterers: Caterer[]; onClose: () => void; onDone: () => void }) {
  const choices = caterers.filter(c => c.is_active || c.id === item?.caterer_id)
  const [f, setF] = useState({ caterer_id: item?.caterer_id ?? choices[0]?.id ?? '', category: item?.category ?? 'plat', name: item?.name ?? '', price: item ? String(item.price_xof) : '',
    description: item?.description ?? '', is_available: item?.is_available ?? true })
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null)
    const price = Number(f.price)
    if (!f.caterer_id || !f.name.trim() || f.name.trim().length > 160 || f.price === '' || !Number.isInteger(price) || price < 0) return setError(tr('k.errItem'))
    setBusy(true)
    const payload = { caterer_id: f.caterer_id, category: f.category, name: f.name.trim(), price_xof: price, description: f.description.trim() || null, is_available: f.is_available }
    let res
    if (item) res = await supabase.from('canteen_menu_items').update(payload).eq('id', item.id)
    else {
      const menu = await supabase.from('canteen_menus').upsert({ menu_date: date }, { onConflict: 'menu_date' }).select('id').single()
      if (menu.error) { setBusy(false); return setError(menu.error.message) }
      res = await supabase.from('canteen_menu_items').insert({ ...payload, menu_id: menu.data.id })
    }
    setBusy(false); if (res.error) setError(res.error.message); else onDone()
  }
  return <Modal onClose={onClose}><form onSubmit={submit} className="space-y-3">
    <h2 className="text-lg font-semibold tracking-tight">{item ? tr('k.editItem') : tr('k.addItem')}</h2>
    <label className="block text-sm text-slate-600">{tr('k.caterer')}<select className="input mt-1" value={f.caterer_id} onChange={e => setF({ ...f, caterer_id: e.target.value })}>{choices.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <div className="flex gap-2"><select className="input" aria-label={tr('k.category')} value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{CATS.map(c => <option key={c} value={c}>{catLabel(c)}</option>)}</select>
      <input type="number" min={0} step={1} className="input" placeholder={tr('k.price')} value={f.price} onChange={e => setF({ ...f, price: e.target.value })} /></div>
    <input className="input" maxLength={160} placeholder={tr('k.itemName')} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
    <textarea className="input" maxLength={300} placeholder={tr('k.description')} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
    <label className="text-sm"><input type="checkbox" checked={f.is_available} onChange={e => setF({ ...f, is_available: e.target.checked })} /> {tr('k.available')}</label>
    {error && <p className="text-sm text-red-600">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>{tr('c.cancel')}</button><button className="btn-primary" disabled={busy}>{tr('c.save')}</button></div>
  </form></Modal>
}
