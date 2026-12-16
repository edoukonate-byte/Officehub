import { useEffect, useMemo, useState } from 'react'
import { supabase, formatXOF } from '../../lib/supabase'
import { tr } from '../../i18n'
import { addDays, fetchAll, fmtShort, todayStr } from './shared'

interface Row { order_date: string; quantity: number; canteen_menu_items: { name: string; price_xof: number } | null }

export default function ReportsTab() {
  const [from, setFrom] = useState(addDays(todayStr(), -6)); const [to, setTo] = useState(todayStr())
  const [rows, setRows] = useState<Row[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null)
  useEffect(() => { (async () => {
    setLoading(true); setError(null)
    // Only confirmed (non-cancelled) orders are counted.
    const r = await fetchAll<Row>((a, b) => supabase.from('meal_orders').select('order_date, quantity, canteen_menu_items(name, price_xof)')
      .eq('status', 'confirmed').gte('order_date', from).lte('order_date', to).order('order_date').range(a, b) as any)
    if (r.error) setError(r.error); setRows(r.data); setLoading(false) })() }, [from, to])

  const stats = useMemo(() => {
    const perDish = new Map<string, { qty: number; amount: number }>(); const perDay = new Map<string, { qty: number; amount: number }>()
    let meals = 0, amount = 0
    for (const r of rows) {
      const price = r.canteen_menu_items?.price_xof ?? 0, name = r.canteen_menu_items?.name ?? '—', amt = r.quantity * price
      meals += r.quantity; amount += amt
      const d = perDish.get(name) ?? { qty: 0, amount: 0 }; perDish.set(name, { qty: d.qty + r.quantity, amount: d.amount + amt })
      const y = perDay.get(r.order_date) ?? { qty: 0, amount: 0 }; perDay.set(r.order_date, { qty: y.qty + r.quantity, amount: y.amount + amt })
    }
    return { meals, amount, perDish: [...perDish.entries()].sort((a, b) => b[1].qty - a[1].qty), perDay: [...perDay.entries()].sort() }
  }, [rows])
  const quick = (days: number) => { setFrom(addDays(todayStr(), -(days - 1))); setTo(todayStr()) }
  const max = Math.max(1, ...stats.perDish.map(([, v]) => v.qty))

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-xs text-slate-500">{tr('k.from')}<input type="date" className="input mt-1 w-40" value={from} max={to} onChange={e => e.target.value && setFrom(e.target.value)} /></label>
      <label className="text-xs text-slate-500">{tr('k.to')}<input type="date" className="input mt-1 w-40" value={to} min={from} onChange={e => e.target.value && setTo(e.target.value)} /></label>
      <button className="btn" onClick={() => { setFrom(todayStr()); setTo(todayStr()) }}>{tr('k.today')}</button>
      <button className="btn" onClick={() => quick(7)}>{tr('k.days7')}</button><button className="btn" onClick={() => quick(30)}>{tr('k.days30')}</button></div>
    {error && <p className="text-sm text-red-600">{error}</p>}
    {loading ? <p className="text-slate-500">{tr('c.loading')}</p> : <>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card p-4"><div className="text-xs text-slate-500">{tr('k.meals')}</div><div className="mt-1 text-2xl font-semibold text-brand">{stats.meals}</div></div>
        <div className="card p-4"><div className="text-xs text-slate-500">{tr('k.amount')}</div><div className="mt-1 text-2xl font-semibold text-brand">{formatXOF(stats.amount)}</div></div></div>
      <section className="card p-4"><h3 className="mb-3 text-sm font-medium">{tr('k.perDish')}</h3>
        {stats.perDish.length === 0 ? <p className="text-sm text-slate-400">{tr('k.noOrders')}</p> : <ul className="space-y-2 text-sm">{stats.perDish.map(([name, v]) => <li key={name}>
          <div className="flex justify-between"><span>{name}</span><span className="text-slate-500">{v.qty} · {formatXOF(v.amount)}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-black/5"><div className="h-full rounded-full bg-brand" style={{ width: `${(v.qty / max) * 100}%` }} /></div></li>)}</ul>}</section>
      {stats.perDay.length > 0 && <section className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50/60 text-left text-xs text-slate-500"><tr><th className="p-2.5">{tr('k.perDay')}</th><th>{tr('k.meals')}</th><th>{tr('k.amount')}</th></tr></thead>
        <tbody>{stats.perDay.map(([d, v]) => <tr key={d} className="border-t border-black/5"><td className="p-2.5 capitalize">{fmtShort(d)}</td><td>{v.qty}</td><td>{formatXOF(v.amount)}</td></tr>)}</tbody></table></section>}
      <p className="text-xs text-slate-400">{tr('k.onlyConfirmed')}</p></>}
  </div>
}
