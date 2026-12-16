import { ChevronLeft, ChevronRight } from 'lucide-react'
import { OFFICE_TZ } from '../../lib/supabase'
import { tr, locale } from '../../i18n'

export const CATS = ['entree', 'plat', 'dessert', 'boisson', 'autre'] as const
export const catLabel = (c: string) => tr('k.cat.' + c)

export interface Caterer { id: string; name: string; whatsapp: string | null; specialty: string | null; is_active: boolean }
export interface Item { id: string; menu_id: string; caterer_id: string; name: string; price_xof: number; category: string; description: string | null; is_available: boolean; canteen_caterers?: { name: string } | null }
export interface Order {
  id: string; user_id: string; item_id: string; order_date: string; status: string; quantity: number; note: string | null; created_at: string
  canteen_menu_items?: { name: string; price_xof: number; canteen_caterers?: { name: string } | null } | null; profiles?: { full_name: string } | null
}
export interface Settings { cutoff_time: string; timezone: string; subsidy_xof: number; orders_paused: boolean; pause_message: string | null }

// Office time == UTC (Africa/Dakar, no DST).
export const todayStr = () => new Intl.DateTimeFormat('en-CA', { timeZone: OFFICE_TZ }).format(new Date())
export const addDays = (s: string, n: number) => new Date(new Date(s + 'T00:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10)
export const fmtDay = (d: string) => new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'))
export const fmtShort = (d: string) => new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'))

export function rpcError(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('orders are closed')) return tr('k.errClosed')
  if (m.includes('item unavailable')) return tr('k.errUnavailable')
  if (m.includes('invalid quantity')) return tr('k.errQty')
  if (m.includes('already has this dish')) return tr('k.errSameDish')
  return msg
}

// PostgREST returns at most 1000 rows per request: read page by page.
export async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<{ data: T[]; error: string | null }> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999)
    if (error) return { data: out, error: error.message }
    out.push(...(data ?? []))
    if (!data || data.length < 1000) break
  }
  return { data: out, error: null }
}

export function DayNav({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  return <div className="flex flex-wrap items-center gap-2">
    <button className="btn px-2" aria-label="Previous day" onClick={() => onChange(addDays(date, -1))}><ChevronLeft size={16} /></button>
    <input type="date" className="input w-44" value={date} onChange={e => e.target.value && onChange(e.target.value)} />
    <button className="btn px-2" aria-label="Next day" onClick={() => onChange(addDays(date, 1))}><ChevronRight size={16} /></button>
    <button className="btn" onClick={() => onChange(todayStr())}>{tr('k.today')}</button>
    <span className="text-sm font-medium capitalize">{fmtDay(date)}</span>
  </div>
}
