import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Modal from '../../components/Modal'
import { tr } from '../../i18n'
import { Caterer } from './shared'

export default function CaterersTab() {
  const [rows, setRows] = useState<Caterer[]>([]); const [form, setForm] = useState<Caterer | 'new' | null>(null); const [error, setError] = useState<string | null>(null); const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('canteen_caterers').select('*').order('name'); if (error) setError(error.message)
    setRows((data ?? []) as Caterer[]); setLoading(false) }, [])
  useEffect(() => { load() }, [load])
  return <div className="space-y-4">
    <div className="flex justify-end"><button className="btn-primary flex items-center gap-1" onClick={() => setForm('new')}><Plus size={15} />{tr('k.addCaterer')}</button></div>
    {error && <p className="text-sm text-red-600">{error}</p>}
    {loading ? <p className="text-slate-500">{tr('c.loading')}</p> : rows.length === 0 ? <p className="text-slate-500">{tr('c.empty')}</p> :
      <ul className="space-y-2">{rows.map(c => <li key={c.id} className="card flex items-center justify-between gap-3 px-4 py-3 text-sm">
        <div className={c.is_active ? '' : 'text-slate-400'}><div className="font-medium">{c.name}{!c.is_active && <span className="ml-2 text-xs">{tr('k.inactive')}</span>}</div>
          <div className="text-xs text-slate-500">{[c.specialty, c.whatsapp && `WhatsApp +${c.whatsapp}`].filter(Boolean).join(' · ')}</div></div>
        <button className="text-xs text-brand underline" onClick={() => setForm(c)}>{tr('k.edit')}</button></li>)}</ul>}
    {form && <CatererModal item={form === 'new' ? null : form} onClose={() => setForm(null)} onDone={() => { setForm(null); load() }} />}
  </div>
}

function CatererModal({ item, onClose, onDone }: { item: Caterer | null; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: item?.name ?? '', whatsapp: item?.whatsapp ?? '', specialty: item?.specialty ?? '', is_active: item?.is_active ?? true })
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null)
    const name = f.name.trim(); const whatsapp = f.whatsapp.replace(/[\s+().-]/g, '')
    if (name.length < 2 || name.length > 100) return setError(tr('k.errCaterer'))
    if (whatsapp && !/^[0-9]{8,15}$/.test(whatsapp)) return setError(tr('k.errWhats'))
    setBusy(true)
    const payload = { name, whatsapp: whatsapp || null, specialty: f.specialty.trim() || null, is_active: f.is_active }
    const { error } = item ? await supabase.from('canteen_caterers').update(payload).eq('id', item.id) : await supabase.from('canteen_caterers').insert(payload)
    setBusy(false); if (error) setError(error.message); else onDone()
  }
  return <Modal onClose={onClose}><form onSubmit={submit} className="space-y-3">
    <h2 className="text-lg font-semibold tracking-tight">{item ? tr('k.editCaterer') : tr('k.addCaterer')}</h2>
    <input className="input" maxLength={100} placeholder={tr('k.name')} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
    <input className="input" inputMode="numeric" placeholder={tr('k.whatsapp')} value={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.value })} />
    <input className="input" maxLength={120} placeholder={tr('k.specialty')} value={f.specialty} onChange={e => setF({ ...f, specialty: e.target.value })} />
    <label className="text-sm"><input type="checkbox" checked={f.is_active} onChange={e => setF({ ...f, is_active: e.target.checked })} /> {tr('k.active')}</label>
    {error && <p className="text-sm text-red-600">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>{tr('c.cancel')}</button><button className="btn-primary" disabled={busy}>{tr('c.save')}</button></div>
  </form></Modal>
}
