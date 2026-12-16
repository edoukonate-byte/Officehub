import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, formatXOF } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthContext'
import { tr } from '../../i18n'
import { CATS, catLabel, DayNav, Item, Order, Settings, rpcError, todayStr } from './shared'

interface Draft { qty: number; note: string }

export default function CanteenPage() {
  const { role, session } = useAuth(); const isOM = role === 'office_manager'; const userId = session!.user.id
  const [date, setDate] = useState(todayStr())
  const [items, setItems] = useState<Item[]>([]); const [orders, setOrders] = useState<Order[]>([])
  const [settings, setSettings] = useState<Settings | null>(null); const [open, setOpen] = useState<boolean | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    const [i, o, s, op] = await Promise.all([
      supabase.from('canteen_menu_items').select('*, canteen_menus!inner(menu_date), canteen_caterers(name)').eq('canteen_menus.menu_date', date).order('created_at'),
      supabase.from('meal_orders').select('*, canteen_menu_items(name, price_xof)').eq('user_id', userId).eq('order_date', date).eq('status', 'confirmed'),
      supabase.from('canteen_settings').select('*').eq('id', 1).single(),
      supabase.rpc('canteen_is_open', { p_date: date })])
    const failed = i.error || o.error || s.error || op.error; if (failed) setError(failed.message)
    setItems((i.data ?? []) as Item[]); setOrders((o.data ?? []) as Order[]); setSettings((s.data ?? null) as Settings | null); setOpen(op.data as boolean | null)
    setDrafts({}); setLoading(false)
  }, [date, userId])
  useEffect(() => { setLoading(true); load() }, [load])

  const orderOf = (itemId: string) => orders.find(o => o.item_id === itemId)
  const draft = (it: Item): Draft => drafts[it.id] ?? { qty: orderOf(it.id)?.quantity ?? 1, note: orderOf(it.id)?.note ?? '' }
  const setDraft = (it: Item, d: Partial<Draft>) => setDrafts({ ...drafts, [it.id]: { ...draft(it), ...d } })
  const canOrder = !!open || isOM

  async function place(it: Item) {
    const d = draft(it); setBusy(it.id); setError(null)
    const { error } = await supabase.rpc('place_meal_order', { p_item: it.id, p_quantity: d.qty, p_note: d.note.trim() || null })
    setBusy(null); if (error) setError(rpcError(error.message)); else load()
  }
  async function cancel(o: Order) {
    setBusy(o.item_id); setError(null)
    const { error } = await supabase.rpc('cancel_meal_order', { p_order: o.id })
    setBusy(null); if (error) setError(rpcError(error.message)); else load()
  }

  const total = orders.reduce((s, o) => s + o.quantity * (o.canteen_menu_items?.price_xof ?? 0), 0)
  const subsidy = settings?.subsidy_xof ?? 0
  const toPay = Math.max(0, total - subsidy)

  const groups = useMemo(() => {
    const byCaterer = new Map<string, Item[]>()
    items.forEach(it => { const k = it.canteen_caterers?.name ?? '—'; byCaterer.set(k, [...(byCaterer.get(k) ?? []), it]) })
    return [...byCaterer.entries()]
  }, [items])

  const banner = settings?.orders_paused
    ? { cls: 'bg-amber-50 text-amber-800', text: settings.pause_message || tr('k.paused') }
    : open ? { cls: 'bg-brand-50 text-brand-700', text: tr('k.openUntil', { time: (settings?.cutoff_time ?? '').slice(0, 5) }) }
    : { cls: 'bg-slate-100 text-slate-700', text: tr('k.closed') }

  return <div className="mx-auto max-w-3xl space-y-5">
    <h1 className="text-2xl font-semibold tracking-tight">{tr('k.title')}</h1>
    <DayNav date={date} onChange={setDate} />
    {!loading && items.length > 0 && <div className={`rounded-xl px-4 py-2.5 text-sm ${banner.cls}`}>{banner.text}{!open && isOM && ` ${tr('k.adminOverride')}`}</div>}
    {error && <p className="text-sm text-red-600">{error}</p>}
    {loading ? <p className="text-slate-500">{tr('c.loading')}</p> : items.length === 0 ? <p className="text-slate-500">{tr('k.noMenu')}</p> :
      groups.map(([caterer, list]) => <section key={caterer} className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-600">{caterer}</h2>
        {CATS.filter(c => list.some(i => i.category === c)).map(c => <div key={c} className="space-y-2">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{catLabel(c)}</div>
          {list.filter(i => i.category === c).map(it => { const o = orderOf(it.id); const d = draft(it); const dirty = !o || o.quantity !== d.qty || (o.note ?? '') !== d.note.trim()
            return <div key={it.id} className={`card p-3 ${!it.is_available ? 'opacity-60' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div><div className="font-medium">{it.name}{o && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-700">{tr('k.ordered')} ×{o.quantity}</span>}</div>
                  {it.description && <div className="text-xs text-slate-500">{it.description}</div>}</div>
                <div className="whitespace-nowrap text-sm font-medium">{formatXOF(it.price_xof)}</div></div>
              {!it.is_available ? <div className="mt-2 text-xs text-slate-500">{tr('k.unavailable')}</div> : canOrder && <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1 text-xs text-slate-500">{tr('k.qty')}
                  <input type="number" min={1} max={20} className="input w-16" value={d.qty} onChange={e => setDraft(it, { qty: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} /></label>
                <input className="input min-w-[140px] flex-1" maxLength={200} placeholder={tr('k.notePh')} value={d.note} onChange={e => setDraft(it, { note: e.target.value })} />
                <button className="btn-primary" disabled={busy === it.id || !dirty} onClick={() => place(it)}>{o ? tr('k.update') : tr('k.order')}</button>
                {o && <button className="btn text-red-600" disabled={busy === it.id} onClick={() => cancel(o)}>{tr('k.cancelOrder')}</button>}</div>}
            </div> })}
        </div>)}
      </section>)}
    {!loading && orders.length > 0 && <div className="card space-y-1 p-4 text-sm">
      <div className="flex justify-between"><span>{tr('k.yourTotal')}</span><span className="font-medium">{formatXOF(total)}</span></div>
      <div className="flex justify-between text-slate-500"><span>{tr('k.subsidy')}</span><span>− {formatXOF(Math.min(subsidy, total))}</span></div>
      <div className="flex justify-between border-t border-black/5 pt-1 font-semibold"><span>{tr('k.toPay')}</span><span>{formatXOF(toPay)}</span></div></div>}
  </div>
}
