import { useCallback, useEffect, useState, FormEvent } from 'react'
import { supabase, formatXOF } from '../../lib/supabase'
import Modal from '../../components/Modal'
import { t, tr } from '../../i18n'

const STATES = ['operational', 'faulty', 'in_repair', 'retired']
const label = (s: string) => { const k = 'f.s.' + s; const v = tr(k); return v === k ? s.replace(/_/g, ' ') : v }
const inDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
const today = () => new Date().toISOString().slice(0, 10)  // office time == UTC (Africa/Dakar)
const nz = (s: string) => (s === '' ? null : s)

export default function FacilitiesPage() {
  const [tab, setTab] = useState<'equipment' | 'vendors'>('equipment')
  return <div className="mx-auto max-w-5xl space-y-4">
    <h1 className="text-xl font-semibold text-brand">{tr('f.title')}</h1>
    <div className="flex gap-2">{(['equipment', 'vendors'] as const).map(k =>
      <button key={k} className={k === tab ? 'btn-primary' : 'btn'} onClick={() => setTab(k)}>{k === 'equipment' ? tr('f.tabEquipment') : tr('f.tabVendors')}</button>)}</div>
    {tab === 'equipment' ? <EquipmentTab /> : <VendorsTab />}
  </div>
}

function EquipmentTab() {
  const [rows, setRows] = useState<any[]>([]); const [vendors, setVendors] = useState<any[]>([]); const [state, setState] = useState(''); const [q, setQ] = useState('')
  const [form, setForm] = useState<any | 'new' | null>(null); const [detail, setDetail] = useState<any | null>(null); const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    let query = supabase.from('equipment').select('*, vendors(name)').order('name')
    if (state) query = query.eq('state', state); if (q) query = query.ilike('name', `%${q}%`)
    const e = await query; const v = await supabase.from('vendors').select('id, name').order('name')
    if (e.error) setError(e.error.message); setRows(e.data ?? []); setVendors(v.data ?? [])
  }, [state, q])
  useEffect(() => { load() }, [load])
  const soon = (d: string | null) => d && d >= today() && d <= inDays(30)
  return <div className="space-y-3">
    <div className="flex gap-2"><input className="input max-w-xs" placeholder={tr('c.search')} value={q} onChange={e => setQ(e.target.value)} />
      <select className="input w-40" value={state} onChange={e => setState(e.target.value)}><option value="">{tr('f.allStates')}</option>{STATES.map(s => <option key={s} value={s}>{label(s)}</option>)}</select>
      <button className="btn-primary ml-auto" onClick={() => setForm('new')}>{tr('f.add')}</button></div>
    {error && <p className="text-sm text-red-600">{error}</p>}
    <div className="overflow-hidden card"><table className="w-full text-sm">
      <thead className="bg-slate-50 text-left text-slate-500"><tr><th className="p-3">{tr('f.colName')}</th><th>{tr('f.colCategory')}</th><th>{tr('f.colLocation')}</th><th>{tr('f.colState')}</th><th>{tr('f.colNextMaint')}</th><th>{tr('f.colWarranty')}</th></tr></thead>
      <tbody>{rows.length === 0 ? <tr><td className="p-6 text-slate-500" colSpan={6}>{t.empty}</td></tr> : rows.map(r =>
        <tr key={r.id} className="cursor-pointer border-t hover:bg-slate-50" onClick={() => setDetail(r)}>
          <td className="p-3 font-medium">{r.name}</td><td>{r.category}</td><td>{r.location}</td>
          <td><span className={`rounded-full px-2 py-0.5 text-xs ${r.state === 'operational' ? 'bg-green-50 text-green-700' : r.state === 'retired' ? 'bg-slate-200 text-slate-600' : 'bg-red-50 text-red-700'}`}>{label(r.state)}</span></td>
          <td className={soon(r.next_maintenance_on) || (r.next_maintenance_on && r.next_maintenance_on < today()) ? 'font-medium text-orange-600' : ''}>{r.next_maintenance_on ?? '—'}</td>
          <td className={soon(r.warranty_end) ? 'font-medium text-orange-600' : ''}>{r.warranty_end ?? '—'}</td></tr>)}</tbody></table></div>
    {form && <EquipmentModal item={form === 'new' ? null : form} vendors={vendors} onClose={() => setForm(null)} onDone={() => { setForm(null); load() }} />}
    {detail && <EquipmentDetail item={detail} vendors={vendors} onClose={() => setDetail(null)} onEdit={() => { setForm(detail); setDetail(null) }} onChanged={load} />}
  </div>
}

function EquipmentModal({ item, vendors, onClose, onDone }: { item: any | null; vendors: any[]; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: item?.name ?? '', category: item?.category ?? '', location: item?.location ?? '', state: item?.state ?? 'operational',
    acquired_on: item?.acquired_on ?? '', warranty_end: item?.warranty_end ?? '', vendor_id: item?.vendor_id ?? '', next_maintenance_on: item?.next_maintenance_on ?? '' })
  const [error, setError] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!f.name.trim() || !f.category.trim()) return setError(tr('f.errNameCat'))
    const payload = { ...f, name: f.name.trim(), category: f.category.trim(), acquired_on: nz(f.acquired_on), warranty_end: nz(f.warranty_end), vendor_id: nz(f.vendor_id), next_maintenance_on: nz(f.next_maintenance_on) }
    const { error } = item ? await supabase.from('equipment').update(payload).eq('id', item.id) : await supabase.from('equipment').insert(payload)
    if (error) setError(error.message); else onDone()
  }
  return <Modal onClose={onClose}><form onSubmit={submit} className="space-y-3 text-sm">
    <h2 className="text-lg font-semibold">{item ? tr('f.edit') : tr('f.add')}</h2>
    <input className="input" placeholder={tr('f.colName')} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
    <div className="flex gap-2"><input className="input" placeholder={tr('f.phCategory')} value={f.category} onChange={e => setF({ ...f, category: e.target.value })} />
      <input className="input" placeholder={tr('f.colLocation')} value={f.location} onChange={e => setF({ ...f, location: e.target.value })} /></div>
    <div className="flex gap-2"><select className="input" value={f.state} onChange={e => setF({ ...f, state: e.target.value })}>{STATES.map(s => <option key={s} value={s}>{label(s)}</option>)}</select>
      <select className="input" value={f.vendor_id} onChange={e => setF({ ...f, vendor_id: e.target.value })}><option value="">{tr('f.noVendor')}</option>{vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></div>
    <div className="grid grid-cols-3 gap-2"><label>{tr('f.acquired')}<input type="date" className="input" value={f.acquired_on} onChange={e => setF({ ...f, acquired_on: e.target.value })} /></label>
      <label>{tr('f.warrantyEnd')}<input type="date" className="input" value={f.warranty_end} onChange={e => setF({ ...f, warranty_end: e.target.value })} /></label>
      <label>{tr('f.colNextMaint')}<input type="date" className="input" value={f.next_maintenance_on} onChange={e => setF({ ...f, next_maintenance_on: e.target.value })} /></label></div>
    {error && <p className="text-red-600">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>{t.cancel}</button><button className="btn-primary">{t.save}</button></div></form></Modal>
}

function EquipmentDetail({ item, vendors, onClose, onEdit, onChanged }: { item: any; vendors: any[]; onClose: () => void; onEdit: () => void; onChanged: () => void }) {
  const [records, setRecords] = useState<any[]>([]); const [reqs, setReqs] = useState<any[]>([]); const [error, setError] = useState<string | null>(null)
  const [f, setF] = useState({ performed_on: today(), description: '', cost_xof: '', vendor_id: '', request_id: '' })
  const load = useCallback(async () => {
    const r = await supabase.from('maintenance_records').select('*, vendors(name)').eq('equipment_id', item.id).order('performed_on', { ascending: false }); setRecords(r.data ?? [])
    const q = await supabase.from('workplace_requests').select('id, ref, title').eq('equipment_id', item.id).order('created_at', { ascending: false }); setReqs(q.data ?? [])
  }, [item.id])
  useEffect(() => { load() }, [load])
  async function add(e: FormEvent) {
    e.preventDefault(); setError(null)
    if (!f.description.trim()) return setError(tr('f.errDescribe'))
    const cost = f.cost_xof === '' ? null : Number(f.cost_xof); if (cost !== null && (!Number.isFinite(cost) || cost < 0)) return setError(tr('f.errCost'))
    const { error } = await supabase.from('maintenance_records').insert({ equipment_id: item.id, performed_on: f.performed_on, description: f.description.trim(), cost_xof: cost, vendor_id: nz(f.vendor_id), request_id: nz(f.request_id) })
    if (error) return setError(error.message)
    setF({ ...f, description: '', cost_xof: '' }); load(); onChanged()
  }
  return <Modal onClose={onClose} wide><div className="space-y-4 text-sm">
    <div className="flex items-start justify-between"><div><h2 className="text-lg font-semibold">{item.name}</h2><div className="text-slate-500">{item.category} · {item.location} · {label(item.state)}</div></div><button className="btn" onClick={onEdit}>{tr('r.edit2')}</button></div>
    <div><h3 className="mb-1 font-medium">{tr('f.linked')}</h3>{reqs.length === 0 ? <p className="text-slate-400">{tr('f.linkedNone')}</p> : <ul>{reqs.map(r => <li key={r.id}>#{r.ref} · {r.title}</li>)}</ul>}</div>
    <div><h3 className="mb-1 font-medium">{tr('f.history')}</h3>
      <ul className="space-y-1">{records.map(r => <li key={r.id} className="rounded-lg bg-slate-50 px-3 py-2">{r.performed_on} · {r.description}{r.vendors?.name && ` · ${r.vendors.name}`}{r.cost_xof != null && ` · ${formatXOF(r.cost_xof)}`}</li>)}{records.length === 0 && <li className="text-slate-400">{t.empty}</li>}</ul></div>
    <form onSubmit={add} className="space-y-2 rounded-lg border p-3"><div className="font-medium">{tr('f.record')}</div>
      <div className="flex gap-2"><input type="date" className="input" value={f.performed_on} onChange={e => setF({ ...f, performed_on: e.target.value })} />
        <input type="number" min={0} className="input" placeholder={tr('f.cost')} value={f.cost_xof} onChange={e => setF({ ...f, cost_xof: e.target.value })} /></div>
      <textarea className="input" placeholder={tr('f.whatDone')} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
      <div className="flex gap-2"><select className="input" value={f.vendor_id} onChange={e => setF({ ...f, vendor_id: e.target.value })}><option value="">{tr('f.noVendor')}</option>{vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
        <select className="input" value={f.request_id} onChange={e => setF({ ...f, request_id: e.target.value })}><option value="">{tr('f.noLinked')}</option>{reqs.map(r => <option key={r.id} value={r.id}>#{r.ref} {r.title}</option>)}</select></div>
      {error && <p className="text-red-600">{error}</p>}<button className="btn-primary">{t.save}</button></form>
  </div></Modal>
}

function VendorsTab() {
  const [vendors, setVendors] = useState<any[]>([]); const [contracts, setContracts] = useState<any[]>([]); const [error, setError] = useState<string | null>(null)
  const [v, setV] = useState({ name: '', contact: '', phone: '', email: '' })
  const [c, setC] = useState({ vendor_id: '', title: '', start_date: today(), end_date: '', amount_xof: '' })
  const load = useCallback(async () => {
    const a = await supabase.from('vendors').select('*').order('name'); const b = await supabase.from('vendor_contracts').select('*, vendors(name)').order('end_date')
    setVendors(a.data ?? []); setContracts(b.data ?? [])
  }, [])
  useEffect(() => { load() }, [load])
  async function addVendor(e: FormEvent) {
    e.preventDefault(); if (!v.name.trim()) return setError(tr('f.errVendor'))
    const { error } = await supabase.from('vendors').insert({ name: v.name.trim(), contact: nz(v.contact), phone: nz(v.phone), email: nz(v.email) })
    if (error) setError(error.message); else { setV({ name: '', contact: '', phone: '', email: '' }); setError(null); load() }
  }
  async function addContract(e: FormEvent) {
    e.preventDefault()
    if (!c.vendor_id || !c.title.trim() || !c.end_date) return setError(tr('f.errContract'))
    if (c.end_date < c.start_date) return setError(tr('f.errDates'))
    const { error } = await supabase.from('vendor_contracts').insert({ vendor_id: c.vendor_id, title: c.title.trim(), start_date: c.start_date, end_date: c.end_date, amount_xof: c.amount_xof === '' ? null : Number(c.amount_xof) })
    if (error) setError(error.message); else { setC({ ...c, title: '', end_date: '', amount_xof: '' }); setError(null); load() }
  }
  return <div className="grid gap-4 md:grid-cols-2">
    {error && <p className="text-sm text-red-600 md:col-span-2">{error}</p>}
    <div className="space-y-2"><h2 className="font-medium">{tr('f.vendors')}</h2>
      <ul className="space-y-1 text-sm">{vendors.map(x => <li key={x.id} className="rounded-lg border bg-white px-3 py-2"><b>{x.name}</b> {x.contact && `· ${x.contact}`} {x.phone && `· ${x.phone}`}</li>)}{vendors.length === 0 && <li className="text-slate-400">{t.empty}</li>}</ul>
      <form onSubmit={addVendor} className="space-y-2 rounded-lg border bg-white p-3"><input className="input" placeholder={tr('f.vendorName')} value={v.name} onChange={e => setV({ ...v, name: e.target.value })} />
        <div className="flex gap-2"><input className="input" placeholder={tr('f.contact')} value={v.contact} onChange={e => setV({ ...v, contact: e.target.value })} /><input className="input" placeholder={tr('f.phone')} value={v.phone} onChange={e => setV({ ...v, phone: e.target.value })} /></div>
        <input className="input" placeholder={tr('c.email')} value={v.email} onChange={e => setV({ ...v, email: e.target.value })} /><button className="btn-primary">{tr('f.addVendor')}</button></form></div>
    <div className="space-y-2"><h2 className="font-medium">{tr('f.contracts')}</h2>
      <ul className="space-y-1 text-sm">{contracts.map(x => { const soon = x.end_date <= inDays(60); return <li key={x.id} className="rounded-lg border bg-white px-3 py-2">
        <b>{x.title}</b> · {x.vendors?.name} · {tr('f.until')} <span className={soon ? 'font-medium text-orange-600' : ''}>{x.end_date}</span>{x.end_date < today() ? ` (${tr('f.expired')})` : soon ? ` (${tr('f.renewSoon')})` : ''}{x.amount_xof != null && ` · ${formatXOF(x.amount_xof)}`}</li> })}
        {contracts.length === 0 && <li className="text-slate-400">{t.empty}</li>}</ul>
      <form onSubmit={addContract} className="space-y-2 rounded-lg border bg-white p-3"><select className="input" value={c.vendor_id} onChange={e => setC({ ...c, vendor_id: e.target.value })}><option value="">{tr('f.vendorPick')}</option>{vendors.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <input className="input" placeholder={tr('f.contractTitle')} value={c.title} onChange={e => setC({ ...c, title: e.target.value })} />
        <div className="flex gap-2"><input type="date" className="input" value={c.start_date} onChange={e => setC({ ...c, start_date: e.target.value })} /><input type="date" className="input" value={c.end_date} onChange={e => setC({ ...c, end_date: e.target.value })} /></div>
        <input type="number" min={0} className="input" placeholder={tr('f.amount')} value={c.amount_xof} onChange={e => setC({ ...c, amount_xof: e.target.value })} /><button className="btn-primary">{tr('f.addContract')}</button></form></div>
  </div>
}
