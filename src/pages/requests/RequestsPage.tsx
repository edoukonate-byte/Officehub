import { useCallback, useEffect, useState, FormEvent } from 'react'
import { supabase, formatDate } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthContext'
import Badge from '../../components/Badge'
import { t, tr } from '../../i18n'
import { CATEGORIES, STATUSES, PRIORITIES, RequestRow, label } from './types'

export default function RequestsPage() {
  const { role, session } = useAuth()
  const isOM = role === 'office_manager'
  const [rows, setRows] = useState<RequestRow[]>([]); const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [fStatus, setFStatus] = useState(''); const [fPriority, setFPriority] = useState(''); const [q, setQ] = useState('')
  const [selected, setSelected] = useState<RequestRow | null>(null); const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    let query = supabase.from('workplace_requests').select('*, profiles(full_name)').order('created_at', { ascending: false })
    if (fStatus) query = query.eq('status', fStatus)
    if (fPriority) query = query.eq('priority', fPriority)
    if (q) query = query.ilike('title', `%${q}%`)
    const { data, error } = await query
    if (error) setError(error.message); else setRows((data ?? []) as RequestRow[])
    setLoading(false)
  }, [fStatus, fPriority, q])
  useEffect(() => { load() }, [load])

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-brand">{isOM ? t.requests : t.myRequests}</h1>
        <button className="btn-primary" onClick={() => setCreating(true)}>{t.newRequest}</button>
      </div>
      <div className="flex gap-2">
        <input className="input max-w-xs" placeholder={tr('c.search')} value={q} onChange={e => setQ(e.target.value)} />
        <select className="input w-40" value={fStatus} onChange={e => setFStatus(e.target.value)}>
          <option value="">{tr('c.allStatuses')}</option>{STATUSES.map(s => <option key={s} value={s}>{label(s)}</option>)}</select>
        <select className="input w-40" value={fPriority} onChange={e => setFPriority(e.target.value)}>
          <option value="">{tr('c.allPriorities')}</option>{PRIORITIES.map(s => <option key={s} value={s}>{label(s)}</option>)}</select>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="overflow-hidden card">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500"><tr>
            <th className="p-3">#</th><th>{tr('c.title')}</th>{isOM && <th>{tr('c.requester')}</th>}<th>{tr('c.category')}</th><th>{tr('c.priority')}</th><th>{tr('c.status')}</th><th>{tr('c.created')}</th></tr></thead>
          <tbody>
            {loading ? <tr><td className="p-6 text-slate-500" colSpan={7}>{t.loading}</td></tr>
              : rows.length === 0 ? <tr><td className="p-6 text-slate-500" colSpan={7}>{t.empty}</td></tr>
              : rows.map(r => (
              <tr key={r.id} className="cursor-pointer border-t hover:bg-slate-50" onClick={() => setSelected(r)}>
                <td className="p-3 text-slate-500">{r.ref}</td><td className="font-medium">{r.title}</td>
                {isOM && <td>{r.profiles?.full_name}</td>}
                <td>{label(r.category)}</td><td><Badge value={r.priority} /></td><td><Badge value={r.status} /></td>
                <td className="text-slate-500">{formatDate(r.created_at)}</td></tr>))}
          </tbody>
        </table>
      </div>
      {creating && <NewRequestModal userId={session!.user.id} onClose={() => setCreating(false)} onDone={() => { setCreating(false); load() }} />}
      {selected && <RequestDrawer req={selected} isOM={isOM} userId={session!.user.id} onClose={() => setSelected(null)} onChanged={load} />}
    </div>
  )
}

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-10 grid place-items-center bg-black/30 p-4" onClick={onClose}>
    <div className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white/95 shadow-2xl backdrop-blur p-6" onClick={e => e.stopPropagation()}>{children}</div></div>
}

function NewRequestModal({ userId, onClose, onDone }: { userId: string; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ title: '', description: '', category: 'facilities', priority: 'medium' })
  const [file, setFile] = useState<File | null>(null); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null)
    if (f.title.trim().length < 3) return setError(tr('c.titleShort'))
    setBusy(true)
    const { data, error } = await supabase.from('workplace_requests').insert({ ...f, requester_id: userId }).select().single()
    if (error) { setError(error.message); setBusy(false); return }
    if (file) {
      const path = `${data.id}/${Date.now()}-${file.name}`
      const up = await supabase.storage.from('request-files').upload(path, file)
      if (up.error) { setError('Request saved, but the attachment failed: ' + up.error.message); setBusy(false); return }
      await supabase.from('request_attachments').insert({ request_id: data.id, storage_path: path, file_name: file.name, uploaded_by: userId })
    }
    onDone()
  }
  return <Modal onClose={onClose}><form onSubmit={submit} className="space-y-3">
    <h2 className="text-lg font-semibold">{t.newRequest}</h2>
    <input className="input" placeholder={t.title} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
    <textarea className="input h-28" placeholder={t.description} required value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
    <div className="flex gap-2">
      <select className="input" value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{CATEGORIES.map(c => <option key={c} value={c}>{label(c)}</option>)}</select>
      <select className="input" value={f.priority} onChange={e => setF({ ...f, priority: e.target.value })}>{PRIORITIES.map(c => <option key={c} value={c}>{label(c)}</option>)}</select>
    </div>
    <input type="file" onChange={e => setFile(e.target.files?.[0] ?? null)} />
    {error && <p className="text-sm text-red-600">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>{t.cancel}</button><button className="btn-primary" disabled={busy}>{t.save}</button></div>
  </form></Modal>
}

function RequestDrawer({ req, isOM, userId, onClose, onChanged }: { req: RequestRow; isOM: boolean; userId: string; onClose: () => void; onChanged: () => void }) {
  const [r, setR] = useState(req); const [comments, setComments] = useState<any[]>([]); const [history, setHistory] = useState<any[]>([])
  const [body, setBody] = useState(''); const [internal, setInternal] = useState(false); const [error, setError] = useState<string | null>(null)
  const loadExtra = useCallback(async () => {
    const c = await supabase.from('request_comments').select('*, profiles(full_name)').eq('request_id', r.id).order('created_at')
    setComments(c.data ?? [])
    const h = await supabase.from('request_history').select('*').eq('request_id', r.id).order('created_at', { ascending: false })
    setHistory(h.data ?? [])
  }, [r.id])
  useEffect(() => { loadExtra() }, [loadExtra])
  const [equip, setEquip] = useState<any[]>([])
  useEffect(() => { if (isOM) supabase.from('equipment').select('id, name, location').order('name').then(({ data }) => setEquip(data ?? [])) }, [isOM])

  async function update(patch: Partial<RequestRow>) {
    const { data, error } = await supabase.from('workplace_requests').update(patch).eq('id', r.id).select().single()
    if (error) return setError(error.message)
    setR({ ...r, ...data }); onChanged(); loadExtra()
  }
  async function addComment(e: FormEvent) {
    e.preventDefault(); if (!body.trim()) return
    const { error } = await supabase.from('request_comments').insert({ request_id: r.id, author_id: userId, body, is_internal: isOM && internal })
    if (error) return setError(error.message)
    setBody(''); loadExtra()
  }
  return <Modal onClose={onClose}><div className="space-y-4">
    <div><div className="text-xs text-slate-500">#{r.ref} · {label(r.category)}</div><h2 className="text-lg font-semibold">{r.title}</h2><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{r.description}</p></div>
    {isOM ? <div className="grid grid-cols-2 gap-2 text-sm">
      <label>{t.status}<select className="input" value={r.status} onChange={e => update({ status: e.target.value })}>{STATUSES.map(s => <option key={s} value={s}>{label(s)}</option>)}</select></label>
      <label>{t.priority}<select className="input" value={r.priority} onChange={e => update({ priority: e.target.value })}>{PRIORITIES.map(s => <option key={s} value={s}>{label(s)}</option>)}</select></label>
      <label>{t.dueDate}<input type="date" className="input" value={r.due_date ?? ''} onChange={e => update({ due_date: e.target.value || null })} /></label>
      <label className="col-span-2">{tr('c.relatedEquipment')}<select className="input" value={r.equipment_id ?? ''} onChange={e => update({ equipment_id: e.target.value || null })}><option value="">{tr('c.none')}</option>{equip.map(q => <option key={q.id} value={q.id}>{q.name}{q.location ? ` (${q.location})` : ''}</option>)}</select></label>
      <label className="col-span-2">{t.contacted}<input className="input" defaultValue={r.contacted_note ?? ''} placeholder={tr('c.contactPh')} onBlur={e => e.target.value !== (r.contacted_note ?? '') && update({ contacted_note: e.target.value })} /></label>
    </div> : <div className="flex gap-2"><Badge value={r.status} /><Badge value={r.priority} /></div>}
    {error && <p className="text-sm text-red-600">{error}</p>}
    <div><h3 className="mb-1 text-sm font-medium">{t.comments}</h3>
      <ul className="space-y-2">{comments.map(c => <li key={c.id} className={`rounded-lg p-2 text-sm ${c.is_internal ? 'bg-amber-50' : 'bg-slate-50'}`}>
        <b>{c.profiles?.full_name}</b>{c.is_internal && <span className="ml-2 text-xs text-amber-700">{t.internalNotes}</span>}<div>{c.body}</div></li>)}</ul>
      <form onSubmit={addComment} className="mt-2 space-y-2"><textarea className="input" value={body} onChange={e => setBody(e.target.value)} />
        <div className="flex items-center justify-between">{isOM ? <label className="text-xs"><input type="checkbox" checked={internal} onChange={e => setInternal(e.target.checked)} /> {t.internalNotes}</label> : <span />}
        <button className="btn-primary">{t.send}</button></div></form></div>
    <div><h3 className="mb-1 text-sm font-medium">{tr('c.history')}</h3><ul className="text-xs text-slate-500">{history.map(h => <li key={h.id}>{formatDate(h.created_at)} · {h.field}: {h.old_value} → {h.new_value}</li>)}</ul></div>
  </div></Modal>
}
