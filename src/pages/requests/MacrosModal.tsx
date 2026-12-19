import { useCallback, useEffect, useState, FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import Modal from '../../components/Modal'
import { t, tr } from '../../i18n'
import { CATEGORIES, STATUSES, label } from './types'

export interface Macro {
  id: string; title: string; body: string; category: string | null; language: string; set_status: string | null; is_active: boolean
}
const EMPTY = { title: '', body: '', category: '', language: 'fr', set_status: '', is_active: true }

export default function MacrosModal({ onClose }: { onClose: () => void }) {
  const [macros, setMacros] = useState<Macro[]>([]); const [error, setError] = useState<string | null>(null)
  const [edit, setEdit] = useState<{ id: string | null; f: typeof EMPTY } | null>(null)
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('request_macros').select('*').order('title')
    if (error) setError(error.message); else setMacros((data ?? []) as Macro[])
  }, [])
  useEffect(() => { load() }, [load])

  async function save(e: FormEvent) {
    e.preventDefault(); if (!edit) return; setError(null)
    const f = edit.f
    if (f.title.trim().length < 2 || f.body.trim().length < 2) return setError(tr('q.macroErr'))
    const payload = { title: f.title.trim(), body: f.body.trim(), category: f.category || null, language: f.language, set_status: f.set_status || null, is_active: f.is_active }
    const { error } = edit.id ? await supabase.from('request_macros').update(payload).eq('id', edit.id) : await supabase.from('request_macros').insert(payload)
    if (error) return setError(error.message)
    setEdit(null); load()
  }
  async function remove(m: Macro) {
    if (!window.confirm(tr('q.macroConfirm'))) return
    const { error } = await supabase.from('request_macros').delete().eq('id', m.id)
    if (error) setError(error.message); else load()
  }

  return <Modal onClose={onClose} wide><div className="space-y-3 text-sm">
    <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">{tr('q.macrosTitle')}</h2>
      {!edit && <button className="btn-primary" onClick={() => setEdit({ id: null, f: { ...EMPTY } })}>{tr('q.macroNew')}</button>}</div>
    {error && <p className="text-red-600">{error}</p>}
    {edit ? <form onSubmit={save} className="space-y-2 rounded-lg border p-3">
      <div className="font-medium">{edit.id ? tr('q.macroEdit') : tr('q.macroNew')}</div>
      <input className="input" placeholder={t.title} value={edit.f.title} onChange={e => setEdit({ ...edit, f: { ...edit.f, title: e.target.value } })} />
      <div className="grid grid-cols-3 gap-2">
        <select className="input" value={edit.f.category} onChange={e => setEdit({ ...edit, f: { ...edit.f, category: e.target.value } })}>
          <option value="">{tr('q.macroAllCat')}</option>{CATEGORIES.map(c => <option key={c} value={c}>{label(c)}</option>)}</select>
        <select className="input" aria-label={t.language} value={edit.f.language} onChange={e => setEdit({ ...edit, f: { ...edit.f, language: e.target.value } })}>
          <option value="fr">Français</option><option value="en">English</option><option value="es">Español</option></select>
        <select className="input" aria-label={tr('q.macroStatusAfter')} value={edit.f.set_status} onChange={e => setEdit({ ...edit, f: { ...edit.f, set_status: e.target.value } })}>
          <option value="">{tr('q.macroNoStatus')}</option>{STATUSES.map(s => <option key={s} value={s}>{label(s)}</option>)}</select></div>
      <textarea className="input h-32" placeholder={tr('q.macroBody')} value={edit.f.body} onChange={e => setEdit({ ...edit, f: { ...edit.f, body: e.target.value } })} />
      <p className="text-xs text-slate-500">{tr('q.macroVars')}</p>
      <label className="flex items-center gap-2"><input type="checkbox" checked={edit.f.is_active} onChange={e => setEdit({ ...edit, f: { ...edit.f, is_active: e.target.checked } })} />{tr('r.active')}</label>
      <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={() => { setEdit(null); setError(null) }}>{t.cancel}</button><button className="btn-primary">{t.save}</button></div>
    </form> : macros.length === 0 ? <p className="text-slate-500">{tr('q.macroNone')}</p> :
      <ul className="space-y-1.5">{macros.map(m => <li key={m.id} className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 ${m.is_active ? '' : 'opacity-50'}`}>
        <div className="min-w-0"><div className="font-medium">{m.title} <span className="text-xs font-normal text-slate-400">· {m.category ? label(m.category) : tr('q.macroAllCat')} · {m.language.toUpperCase()}{!m.is_active && ` · ${tr('q.macroOff')}`}</span></div>
          <div className="truncate text-slate-500">{m.body.replace(/\n/g, ' ')}</div></div>
        <div className="flex shrink-0 gap-2"><button className="btn" onClick={() => setEdit({ id: m.id, f: { title: m.title, body: m.body, category: m.category ?? '', language: m.language, set_status: m.set_status ?? '', is_active: m.is_active } })}>{tr('r.edit2')}</button>
          <button className="btn" onClick={() => remove(m)}>{tr('q.macroDelete')}</button></div></li>)}</ul>}
  </div></Modal>
}
