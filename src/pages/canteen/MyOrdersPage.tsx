import { useCallback, useEffect, useState } from 'react'
import { supabase, formatXOF } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthContext'
import { tr } from '../../i18n'
import { Order, addDays, fmtShort, rpcError, todayStr } from './shared'

export default function MyOrdersPage() {
  const { session } = useAuth(); const userId = session!.user.id
  const [orders, setOrders] = useState<Order[]>([]); const [openDays, setOpenDays] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('meal_orders').select('*, canteen_menu_items(name, price_xof, canteen_caterers(name))')
      .eq('user_id', userId).gte('order_date', addDays(todayStr(), -60)).order('order_date', { ascending: false }).order('created_at', { ascending: false }).limit(300)
    if (error) setError(error.message)
    const list = (data ?? []) as Order[]; setOrders(list)
    const days = [...new Set(list.filter(o => o.status === 'confirmed').map(o => o.order_date))]
    const res = await Promise.all(days.map(d => supabase.rpc('canteen_is_open', { p_date: d })))
    setOpenDays(Object.fromEntries(days.map((d, i) => [d, !!res[i].data]))); setLoading(false)
  }, [userId])
  useEffect(() => { load() }, [load])

  async function cancel(o: Order) {
    setError(null); const { error } = await supabase.rpc('cancel_meal_order', { p_order: o.id })
    if (error) setError(rpcError(error.message)); else load()
  }
  const byDay = orders.reduce<Record<string, Order[]>>((a, o) => { (a[o.order_date] ??= []).push(o); return a }, {})

  return <div className="mx-auto max-w-3xl space-y-4">
    <div className="flex items-baseline justify-between"><h1 className="text-2xl font-semibold tracking-tight">{tr('k.myTitle')}</h1><span className="text-xs text-slate-400">{tr('k.lastDays')}</span></div>
    {error && <p className="text-sm text-red-600">{error}</p>}
    {loading ? <p className="text-slate-500">{tr('c.loading')}</p> : orders.length === 0 ? <p className="text-slate-500">{tr('k.noOrders')}</p> :
      Object.entries(byDay).map(([day, list]) => { const total = list.filter(o => o.status === 'confirmed').reduce((s, o) => s + o.quantity * (o.canteen_menu_items?.price_xof ?? 0), 0)
        return <section key={day} className="card p-3">
          <div className="mb-2 flex justify-between text-sm"><span className="font-medium capitalize">{fmtShort(day)}</span><span className="text-slate-500">{formatXOF(total)}</span></div>
          <ul className="space-y-1.5 text-sm">{list.map(o => <li key={o.id} className={`flex items-center justify-between gap-2 ${o.status === 'cancelled' ? 'text-slate-400 line-through' : ''}`}>
            <span>{o.quantity} × {o.canteen_menu_items?.name}{o.canteen_menu_items?.canteen_caterers?.name ? ` · ${o.canteen_menu_items.canteen_caterers.name}` : ''}{o.note ? ` (${o.note})` : ''}</span>
            <span className="flex items-center gap-2 whitespace-nowrap">{o.status === 'cancelled' ? <span className="text-xs no-underline">{tr('k.cancelled')}</span> : <span>{formatXOF(o.quantity * (o.canteen_menu_items?.price_xof ?? 0))}</span>}
              {o.status === 'confirmed' && openDays[day] && <button className="text-xs text-red-600 underline" onClick={() => cancel(o)}>{tr('c.cancel')}</button>}</span></li>)}</ul>
        </section> })}
  </div>
}
