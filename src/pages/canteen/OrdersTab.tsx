import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Download, MessageCircle, Copy } from 'lucide-react'
import { supabase, formatXOF, formatDate } from '../../lib/supabase'
import Modal from '../../components/Modal'
import { tr } from '../../i18n'
import { DayNav, Item, Order, fmtDay, rpcError, todayStr } from './shared'
import { SummaryRow, exportDayXlsx } from './export'

export default function OrdersTab() {
  const [date, setDate] = useState(todayStr())
  const [summary, setSummary] = useState<SummaryRow[]>([]); const [orders, setOrders] = useState<Order[]>([]); const [items, setItems] = useState<Item[]>([])
  const [menu, setMenu] = useState<{ id: string; is_closed: boolean } | null>(null); const [open, setOpen] = useState<boolean | null>(null)
  const [copied, setCopied] = useState<string | null>(null); const [edit, setEdit] = useState<Order | null>(null); const [hist, setHist] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    const [s, o, m, i, op] = await Promise.all([
      supabase.from('canteen_daily_summary').select('*').eq('order_date', date).order('caterer_name').order('dish'),
      supabase.from('meal_orders').select('*, profiles(full_name), canteen_menu_items(name, price_xof, canteen_caterers(name))').eq('order_date', date).order('created_at'),
      supabase.from('canteen_menus').select('id, is_closed').eq('menu_date', date).maybeSingle(),
      supabase.from('canteen_menu_items').select('*, canteen_menus!inner(menu_date), canteen_caterers(name)').eq('canteen_menus.menu_date', date).order('name'),
      supabase.rpc('canteen_is_open', { p_date: date })])
    const failed = s.error || o.error || m.error || i.error; if (failed) setError(failed.message)
    setSummary((s.data ?? []) as SummaryRow[]); setOrders((o.data ?? []) as Order[]); setMenu(m.data as typeof menu); setItems((i.data ?? []) as Item[]); setOpen(op.data as boolean | null); setLoading(false)
  }, [date])
  useEffect(() => { setLoading(true); load() }, [load])

  async function toggleClose() {
    if (!menu) return; setError(null)
    const { error } = await supabase.from('canteen_menus').update({ is_closed: !menu.is_closed, closed_at: menu.is_closed ? null : new Date().toISOString() }).eq('id', menu.id)
    if (error) setError(error.message); else load()
  }
  async function cancel(o: Order) {
    if (!window.confirm(tr('k.confirmCancel'))) return
    const { error } = await supabase.rpc('cancel_meal_order', { p_order: o.id }); if (error) setError(rpcError(error.message)); else load()
  }
  // Manual hand-off to the caterer: the Office Manager opens WhatsApp or copies the text himself (nothing is sent automatically).
  const recap = (caterer: string, list: SummaryRow[]) => {
    const lines = list.map(r => `• ${r.quantity} × ${r.dish} (${formatXOF(r.price_xof)})${r.employees ? ` — ${r.employees}` : ''}`)
    const total = list.reduce((s, r) => s + r.total_xof, 0)
    return `${caterer} — ${tr('k.msgOrder', { date: fmtDay(date) })}\n\n${lines.join('\n')}\n\n${tr('k.msgTotal')} : ${formatXOF(total)}`
  }
  const sendWhatsapp = (caterer: string, list: SummaryRow[]) => {
    const number = list[0]?.whatsapp; if (!number) return setError(tr('k.noWhatsapp'))
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(recap(caterer, list))}`, '_blank', 'noopener')
  }
  const copyRecap = async (caterer: string, list: SummaryRow[]) => {
    try { await navigator.clipboard.writeText(recap(caterer, list)); setError(null); setCopied(caterer); setTimeout(() => setCopied(null), 2500) }
    catch { setError(tr('k.errCopy')) }
  }
  const totalMeals = summary.reduce((s, r) => s + r.quantity, 0); const totalAmount = summary.reduce((s, r) => s + r.total_xof, 0)
  const groups = [...summary.reduce((m, r) => m.set(r.caterer_name, [...(m.get(r.caterer_name) ?? []), r]), new Map<string, SummaryRow[]>())]

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><DayNav date={date} onChange={setDate} />
      <div className="flex items-center gap-2">
        {menu && <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${open ? 'bg-brand-100 text-brand-700' : 'bg-slate-200 text-slate-600'}`}>{open ? tr('k.openBadge') : tr('k.closedBadge')}</span>}
        {menu && <button className="btn" onClick={toggleClose}>{menu.is_closed ? tr('k.reopen') : tr('k.closeOrders')}</button>}
        <button className="btn flex items-center gap-1" disabled={summary.length === 0} onClick={() => exportDayXlsx(date, summary).catch(e => setError(String(e?.message ?? e)))}><Download size={15} />{tr('k.exportXlsx')}</button></div></div>
    {error && <p className="text-sm text-red-600">{error}</p>}
    {loading ? <p className="text-slate-500">{tr('c.loading')}</p> : orders.length === 0 ? <p className="text-slate-500">{tr('k.noOrders')}</p> : <>
      <section className="space-y-2"><h3 className="text-sm font-medium">{tr('k.summary')}</h3>
        {groups.map(([caterer, list]) => <div key={caterer} className="card overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 px-2.5 py-2"><span className="text-sm font-semibold">{caterer}</span>
            <div className="flex items-center gap-2"><button className="btn flex items-center gap-1" onClick={() => copyRecap(caterer, list)}><Copy size={14} />{copied === caterer ? tr('k.copied') : tr('k.copyRecap')}</button>
              <button className="btn-primary flex items-center gap-1" disabled={!list[0]?.whatsapp} title={list[0]?.whatsapp ? '' : tr('k.noWhatsapp')} onClick={() => sendWhatsapp(caterer, list)}><MessageCircle size={14} />{tr('k.sendWhatsapp')}</button></div></div>
          <table className="w-full text-sm">
          <thead className="bg-slate-50/60 text-left text-xs text-slate-500"><tr><th className="p-2.5">{tr('k.dish')}</th><th>{tr('k.unit')}</th><th>{tr('k.qtyFull')}</th><th>{tr('k.totalDish')}</th><th>{tr('k.employees')}</th></tr></thead>
          <tbody>{list.map(r => <tr key={r.dish} className="border-t border-black/5 align-top"><td className="p-2.5 font-medium">{r.dish}</td><td className="whitespace-nowrap">{formatXOF(r.price_xof)}</td><td>{r.quantity}</td>
            <td className="whitespace-nowrap">{formatXOF(r.total_xof)}</td><td className="max-w-[320px] text-xs text-slate-500">{r.employees}</td></tr>)}</tbody></table></div>)}
        <div className="flex justify-end gap-6 text-sm font-semibold"><span>{totalMeals} {tr('k.meals').toLowerCase()}</span><span>{tr('k.grand')} : {formatXOF(totalAmount)}</span></div></section>
      <section className="space-y-2"><h3 className="text-sm font-medium">{tr('k.allOrders')}</h3>
        <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50/60 text-left text-xs text-slate-500"><tr><th className="p-2.5">{tr('k.employee')}</th><th>{tr('k.dish')}</th><th>{tr('k.qty')}</th><th>{tr('k.totalDish')}</th><th /></tr></thead>
          <tbody>{orders.map(o => <tr key={o.id} className={`border-t border-black/5 ${o.status === 'cancelled' ? 'text-slate-400 line-through' : ''}`}>
            <td className="p-2.5">{o.profiles?.full_name}</td><td>{o.canteen_menu_items?.name}{o.note ? ` (${o.note})` : ''}</td><td>{o.quantity}</td>
            <td className="whitespace-nowrap">{formatXOF(o.quantity * (o.canteen_menu_items?.price_xof ?? 0))}</td>
            <td className="space-x-3 whitespace-nowrap p-2.5 text-right text-xs">{o.status === 'confirmed' ? <>
              <button className="text-brand underline" onClick={() => setEdit(o)}>{tr('k.edit')}</button>
              <button className="text-red-600 underline" onClick={() => cancel(o)}>{tr('c.cancel')}</button></> : <span className="no-underline">{tr('k.cancelled')}</span>}
              <button className="text-slate-500 underline" onClick={() => setHist(o)}>{tr('k.history')}</button></td></tr>)}</tbody></table></div></section></>}
    {edit && <EditModal order={edit} items={items} onClose={() => setEdit(null)} onDone={() => { setEdit(null); load() }} />}
    {hist && <HistoryModal order={hist} onClose={() => setHist(null)} />}
  </div>
}

function EditModal({ order, items, onClose, onDone }: { order: Order; items: Item[]; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ item: order.item_id, qty: order.quantity, note: order.note ?? '' }); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null)
    if (!Number.isInteger(f.qty) || f.qty < 1 || f.qty > 20) return setError(tr('k.errQty'))
    setBusy(true); const { error } = await supabase.rpc('admin_update_meal_order', { p_order: order.id, p_item: f.item, p_quantity: f.qty, p_note: f.note.trim() || null })
    setBusy(false); if (error) setError(rpcError(error.message)); else onDone()
  }
  return <Modal onClose={onClose}><form onSubmit={submit} className="space-y-3">
    <h2 className="text-lg font-semibold tracking-tight">{tr('k.edit')} · {order.profiles?.full_name}</h2>
    <select className="input" value={f.item} onChange={e => setF({ ...f, item: e.target.value })}>{items.map(i => <option key={i.id} value={i.id}>{i.name} — {formatXOF(i.price_xof)}</option>)}</select>
    <div className="flex gap-2"><input type="number" min={1} max={20} className="input w-24" aria-label={tr('k.qtyFull')} value={f.qty} onChange={e => setF({ ...f, qty: Number(e.target.value) })} />
      <input className="input" maxLength={200} placeholder={tr('k.notePh')} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></div>
    {error && <p className="text-sm text-red-600">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>{tr('c.cancel')}</button><button className="btn-primary" disabled={busy}>{tr('c.save')}</button></div>
  </form></Modal>
}

function HistoryModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const [rows, setRows] = useState<any[] | null>(null)
  useEffect(() => { (async () => {
    const h = await supabase.from('meal_order_history').select('*, profiles(full_name)').eq('order_id', order.id).order('created_at')
    const ids = [...new Set((h.data ?? []).flatMap((r: any) => [r.old_item, r.new_item]).filter(Boolean))]
    const names = ids.length ? await supabase.from('canteen_menu_items').select('id, name').in('id', ids) : { data: [] as any[] }
    const nm = Object.fromEntries((names.data ?? []).map((x: any) => [x.id, x.name]))
    setRows((h.data ?? []).map((r: any) => ({ ...r, oldName: nm[r.old_item], newName: nm[r.new_item] }))) })() }, [order.id])
  return <Modal onClose={onClose}><h2 className="mb-3 text-lg font-semibold tracking-tight">{tr('k.history')} · {order.profiles?.full_name}</h2>
    {!rows ? <p className="text-slate-500">{tr('c.loading')}</p> : rows.length === 0 ? <p className="text-slate-400">{tr('k.noHistory')}</p> :
      <ul className="space-y-1.5 text-sm">{rows.map(r => <li key={r.id} className="rounded-lg bg-slate-50 px-3 py-2"><div className="text-xs text-slate-500">{formatDate(r.created_at)} · {r.profiles?.full_name ?? '—'}</div>
        <div><b>{r.action}</b>{(r.oldName || r.newName) && ` · ${r.oldName ?? ''}${r.oldName && r.newName ? ' → ' : ''}${r.newName ?? ''}`}{r.old_quantity != null && ` · ×${r.old_quantity} → ×${r.new_quantity}`}</div></li>)}</ul>}
    <div className="mt-4 flex justify-end"><button className="btn" onClick={onClose}>{tr('c.cancel')}</button></div></Modal>
}
