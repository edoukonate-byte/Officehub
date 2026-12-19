import { useCallback, useEffect, useMemo, useState, FormEvent } from 'react'
import { supabase, formatDate } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthContext'
import Badge from '../../components/Badge'
import { t, tr, getLang } from '../../i18n'
import { CATEGORIES, STATUSES, PRIORITIES, RequestRow, label } from './types'
import MacrosModal, { Macro } from './MacrosModal'

const OPEN = ['new', 'in_progress', 'waiting']
const RANK: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 }
const todayStr = () => new Date().toISOString().slice(0, 10)  // office time == UTC (Africa/Dakar)
const isOverdue = (r: RequestRow) => !!r.due_date && r.due_date < todayStr() && OPEN.includes(r.status)
function ageLabel(iso: string) {
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3600000)
  if (h < 1) return tr('q.ageNow'); if (h < 24) return tr('q.ageHours', { n: h }); return tr('q.ageDays', { n: Math.floor(h / 24) })
}

export default function RequestsPage() {
  const { role, session } = useAuth()
  const isOM = role === 'office_manager'
  const [rows, setRows] = useState<RequestRow[]>([]); const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [fStatus, setFStatus] = useState(''); const [fPriority, setFPriority] = useState(''); const [q, setQ] = useState('')
  const [selected, setSelected] = useState<RequestRow | null>(null); const [creating, setCreating] = useState(false)
  const [view, setView] = useState<'queue' | 'all' | null>(null); const [qf, setQf] = useState(''); const [macrosOpen, setMacrosOpen] = useState(false)
  const queue = isOM && (view ?? 'queue') === 'queue'

  const load = useCallback(async () => {
    setLoading(true)
    let query = supabase.from('workplace_requests').select('*, profiles(full_name)').order('created_at', { ascending: false })
    if (queue) query = query.in('status', OPEN); else if (fStatus) query = query.eq('status', fStatus)
    if (fPriority) query = query.eq('priority', fPriority)
    if (q) query = query.ilike('title', `%${q}%`)
    const { data, error } = await query
    if (error) setError(error.message); else setRows((data ?? []) as RequestRow[])
    setLoading(false)
  }, [fStatus, fPriority, q, queue])
  useEffect(() => { load() }, [load])

  const counts = useMemo(() => ({
    new: rows.filter(r => r.status === 'new').length, in_progress: rows.filter(r => r.status === 'in_progress').length,
    waiting: rows.filter(r => r.status === 'waiting').length, overdue: rows.filter(isOverdue).length, urgent: rows.filter(r => r.priority === 'urgent').length }), [rows])
  const shown = useMemo(() => {
    if (!queue) return rows
    const f = rows.filter(r => !qf || (qf === 'overdue' ? isOverdue(r) : qf === 'urgent' ? r.priority === 'urgent' : r.status === qf))
    return [...f].sort((a, b) => (RANK[a.priority] ?? 9) - (RANK[b.priority] ?? 9) || a.created_at.localeCompare(b.created_at))
  }, [rows, queue, qf])

  async function take(r: RequestRow) {
    const { error } = await supabase.from('workplace_requests').update({ status: 'in_progress' }).eq('id', r.id)
    if (error) setError(error.message); else load()
  }
  const chips: [string, string, number][] = [['new', tr('q.cNew'), counts.new], ['in_progress', tr('q.cProgress'), counts.in_progress],
    ['waiting', tr('q.cWaiting'), counts.waiting], ['overdue', tr('q.cOverdue'), counts.overdue], ['urgent', tr('q.cUrgent'), counts.urgent]]
  const cols = 7 + (queue ? 2 : 0)

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold text-brand">{isOM ? t.requests : t.myRequests}</h1>
        <div className="flex items-center gap-2">
          {isOM && <div className="seg"><button className={`seg-btn ${queue ? 'seg-btn-on' : ''}`} onClick={() => { setView('queue'); setQf('') }}>{tr('q.queue')}</button>
            <button className={`seg-btn ${!queue ? 'seg-btn-on' : ''}`} onClick={() => setView('all')}>{tr('q.all')}</button></div>}
          {isOM && <button className="btn" onClick={() => setMacrosOpen(true)}>{tr('q.manageMacros')}</button>}
          <button className="btn-primary" onClick={() => setCreating(true)}>{t.newRequest}</button>
        </div>
      </div>
      {queue && <div className="flex flex-wrap gap-2">{chips.map(([k, name, n]) =>
        <button key={k} onClick={() => setQf(qf === k ? '' : k)} className={`card px-3 py-2 text-left transition ${qf === k ? 'ring-2 ring-brand' : 'hover:bg-slate-50'}`}>
          <div className={`text-xl font-semibold ${k === 'overdue' && n > 0 ? 'text-red-600' : k === 'urgent' && n > 0 ? 'text-orange-600' : 'text-brand'}`}>{n}</div>
          <div className="text-xs text-slate-500">{name}</div></button>)}</div>}
      <div className="flex gap-2">
        <input className="input max-w-xs" placeholder={tr('c.search')} value={q} onChange={e => setQ(e.target.value)} />
        {!queue && <select className="input w-40" value={fStatus} onChange={e => setFStatus(e.target.value)}>
          <option value="">{tr('c.allStatuses')}</option>{STATUSES.map(s => <option key={s} value={s}>{label(s)}</option>)}</select>}
        <select className="input w-40" value={fPriority} onChange={e => setFPriority(e.target.value)}>
          <option value="">{tr('c.allPriorities')}</option>{PRIORITIES.map(s => <option key={s} value={s}>{label(s)}</option>)}</select>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="overflow-hidden card">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500"><tr>
            <th className="p-3">#</th><th>{tr('c.title')}</th>{isOM && <th>{tr('c.requester')}</th>}<th>{tr('c.category')}</th><th>{tr('c.priority')}</th><th>{tr('c.status')}</th>
            <th>{queue ? tr('q.age') : tr('c.created')}</th>{queue && <th />}</tr></thead>
          <tbody>
            {loading ? <tr><td className="p-6 text-slate-500" colSpan={cols}>{t.loading}</td></tr>
              : shown.length === 0 ? <tr><td className="p-6 text-slate-500" colSpan={cols}>{queue ? tr('q.queueEmpty') : t.empty}</td></tr>
              : shown.map(r => (
              <tr key={r.id} className="cursor-pointer border-t hover:bg-slate-50" onClick={() => setSelected(r)}>
                <td className="p-3 text-slate-500">{r.ref}</td><td className="font-medium">{r.title}</td>
                {isOM && <td>{r.profiles?.full_name}</td>}
                <td>{label(r.category)}</td><td><Badge value={r.priority} /></td><td><Badge value={r.status} /></td>
                <td className="text-slate-500">{queue ? <>{ageLabel(r.created_at)}{r.due_date && <div className={`text-xs ${isOverdue(r) ? 'font-medium text-red-600' : ''}`}>{tr('q.due', { date: r.due_date })}</div>}</> : formatDate(r.created_at)}</td>
                {queue && <td className="pr-3 text-right">{r.status === 'new' && <button className="btn" onClick={e => { e.stopPropagation(); take(r) }}>{tr('q.take')}</button>}</td>}</tr>))}
          </tbody>
        </table>
      </div>
      {creating && <NewRequestModal userId={session!.user.id} onClose={() => setCreating(false)} onDone={() => { setCreating(false); load() }} />}
      {selected && <RequestDrawer req={selected} isOM={isOM} userId={session!.user.id} onClose={() => setSelected(null)} onChanged={load} />}
      {macrosOpen && <MacrosModal onClose={() => setMacrosOpen(false)} />}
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
      if (up.error) { setError(tr('q.attachFail') + up.error.message); setBusy(false); return }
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
  const [macros, setMacros] = useState<Macro[]>([]); const [pendingStatus, setPendingStatus] = useState<string | null>(null)
  useEffect(() => { if (isOM) supabase.from('request_macros').select('*').eq('is_active', true).order('title').then(({ data }) => setMacros((data ?? []) as Macro[])) }, [isOM])
  const usable = macros.filter(m => !m.category || m.category === r.category)
    .sort((a, b) => Number(b.language === getLang()) - Number(a.language === getLang()) || a.title.localeCompare(b.title))
  type Triage = { category: string; priority: string; reason: string; macro_id: string | null; draft_reply: string }
  const [ai, setAi] = useState<Triage | null>(null); const [aiBusy, setAiBusy] = useState(false); const [aiErr, setAiErr] = useState<string | null>(null)
  const [aiMsg, setAiMsg] = useState<string | null>(null)
  const logAi = (action: string, detail?: string) => supabase.rpc('log_ai_triage', { p_request: r.id, p_action: action, p_detail: detail ?? null }).then(() => loadExtra())
  async function suggest() {
    setAiBusy(true); setAiErr(null); setAiMsg(null); setAi(null)
    const { data, error } = await supabase.functions.invoke('triage-request', { body: { request_id: r.id } })
    setAiBusy(false)
    if (error) {
      let code = 'unknown'; try { code = (await (error as any).context?.json?.())?.error ?? 'unknown' } catch { /* ignore */ }
      return setAiErr(code === 'missing_api_key' ? tr('q.aiErrKey') : tr('q.aiErr'))
    }
    setAi(data as Triage)
  }
  async function applyTriage() {
    if (!ai) return
    const patch: Partial<RequestRow> = {}
    if (ai.category !== r.category) patch.category = ai.category
    if (ai.priority !== r.priority) patch.priority = ai.priority
    if (Object.keys(patch).length) await update(patch)
    await logAi('applied_triage', `${ai.category} / ${ai.priority}`); setAiMsg(tr('q.aiApplied'))
  }
  function useDraft() {
    if (!ai) return
    const m = macros.find(x => x.id === ai.macro_id)
    setBody(b => b.trim() ? b.trimEnd() + '\n\n' + ai.draft_reply : ai.draft_reply); setInternal(false)
    setPendingStatus(m?.set_status && m.set_status !== r.status ? m.set_status : null)
    logAi('used_draft'); setAi(null); setAiMsg(tr('q.aiDraftIn'))
  }
  function dismissAi() { logAi('dismissed'); setAi(null); setAiMsg(null) }
  function applyMacro(id: string) {
    const m = macros.find(x => x.id === id); if (!m) return
    const first = (r.profiles?.full_name ?? '').trim().split(/\s+/)[0] ?? ''
    const text = m.body.replace(/\{prenom\}/g, first).replace(/\{ref\}/g, String(r.ref)).replace(/\{titre\}/g, r.title)
    setBody(b => b.trim() ? b.trimEnd() + '\n\n' + text : text); setInternal(false)
    setPendingStatus(m.set_status && m.set_status !== r.status ? m.set_status : null)
  }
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
    if (pendingStatus) { await update({ status: pendingStatus }); setPendingStatus(null) }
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
    {isOM && <div className="space-y-2">
      {!ai && <button className="btn" disabled={aiBusy} onClick={suggest}>{aiBusy ? tr('q.aiBusy') : tr('q.aiButton')}</button>}
      {aiErr && <p className="text-sm text-red-600">{aiErr}</p>}
      {aiMsg && !ai && <p className="text-sm text-brand">{aiMsg}</p>}
      {ai && <div className="space-y-2 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm">
        <div className="font-medium text-brand-700">{tr('q.aiTitle')}</div>
        <div className="flex flex-wrap items-center gap-2"><span>{tr('c.category')} :</span><b>{label(ai.category)}</b><span>· {tr('c.priority')} :</span><Badge value={ai.priority} /></div>
        {ai.reason && <p className="text-slate-600">{ai.reason}</p>}
        {ai.category === r.category && ai.priority === r.priority ? <p className="text-xs text-slate-500">{tr('q.aiSame')}</p>
          : <button className="btn" onClick={applyTriage}>{tr('q.aiApply')}</button>}
        <div className="font-medium">{tr('q.aiDraft')}{ai.macro_id && macros.find(m => m.id === ai.macro_id) && <span className="ml-2 text-xs font-normal text-slate-500">{tr('q.aiMacro')} « {macros.find(m => m.id === ai.macro_id)!.title} »</span>}</div>
        <p className="whitespace-pre-wrap rounded-lg bg-white p-2">{ai.draft_reply}</p>
        <div className="flex flex-wrap gap-2"><button className="btn-primary" onClick={useDraft}>{tr('q.aiUseDraft')}</button><button className="btn" onClick={dismissAi}>{tr('q.aiDismiss')}</button></div>
        <p className="text-xs text-slate-500">{tr('q.aiNote')}</p></div>}
    </div>}
    <div><h3 className="mb-1 text-sm font-medium">{t.comments}</h3>
      <ul className="space-y-2">{comments.map(c => <li key={c.id} className={`rounded-lg p-2 text-sm ${c.is_internal ? 'bg-amber-50' : 'bg-slate-50'}`}>
        <b>{c.profiles?.full_name}</b>{c.is_internal && <span className="ml-2 text-xs text-amber-700">{t.internalNotes}</span>}<div>{c.body}</div></li>)}</ul>
      <form onSubmit={addComment} className="mt-2 space-y-2">
        {isOM && usable.length > 0 && <select className="input" value="" onChange={e => applyMacro(e.target.value)}><option value="">{tr('q.macroPick')}</option>
          {usable.map(m => <option key={m.id} value={m.id}>{m.title} ({m.language.toUpperCase()})</option>)}</select>}
        <textarea className="input h-24" value={body} onChange={e => { setBody(e.target.value); if (!e.target.value.trim()) setPendingStatus(null) }} />
        {pendingStatus && <p className="text-xs text-brand">{tr('q.macroStatusHint', { s: label(pendingStatus) })}</p>}
        <div className="flex items-center justify-between">{isOM ? <label className="text-xs"><input type="checkbox" checked={internal} onChange={e => setInternal(e.target.checked)} /> {t.internalNotes}</label> : <span />}
        <button className="btn-primary">{t.send}</button></div></form></div>
    <div><h3 className="mb-1 text-sm font-medium">{tr('c.history')}</h3><ul className="text-xs text-slate-500">{history.filter(h => isOM || h.field !== 'ai_triage').map(h => h.field === 'ai_triage'
          ? <li key={h.id}>{formatDate(h.created_at)} · {tr('q.aiH.' + h.old_value)}{h.new_value ? ` (${h.new_value})` : ''}</li>
          : <li key={h.id}>{formatDate(h.created_at)} · {h.field}: {h.old_value} → {h.new_value}</li>)}</ul></div>
  </div></Modal>
}
