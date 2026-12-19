import { supabase } from '../../lib/supabase'
import { tr } from '../../i18n'

export interface Site { id: string; name: string; address: string | null }
export interface Space { id: string; site_id: string; name: string; cols: number; rows: number }
export type Kind = 'desk' | 'wall' | 'door' | 'room' | 'plant'
export interface Cell { id: string; space_id: string; x: number; y: number; kind: Kind; label: string | null }
export interface DBooking { id: string; desk_id: string; user_id: string | null; booked_name: string; start_at: string; end_at: string; released_at: string | null; created_by: string }

// Le bureau et l'heure locale (Africa/Dakar) sont identiques à UTC : une date + une heure se convertissent directement.
export const toISO = (date: string, time: string) => `${date}T${time}:00.000Z`
export const todayStr = () => new Date().toISOString().slice(0, 10)
export const hhmm = (iso: string) => iso.slice(11, 16)
export const effEnd = (b: DBooking) => b.released_at && b.released_at < b.end_at ? b.released_at : b.end_at
// Une réservation est active si elle recouvre [s, e) et n'a pas été libérée avant son début.
export const overlaps = (b: DBooking, s: string, e: string) => b.start_at < e && effEnd(b) > s && effEnd(b) > b.start_at
export const sortCells = (a: Cell, b: Cell) => a.y - b.y || a.x - b.x

export function errMsg(e: { message?: string } | null): string {
  const m = e?.message ?? ''
  const code = m.match(/desk_[a-z_]+/)?.[0]
  if (code && tr(`w.err.${code}`) !== `w.err.${code}`) return tr(`w.err.${code}`)
  return tr('w.err.other', { msg: m })
}
export async function releaseBooking(id: string) {
  const { error } = await supabase.rpc('release_desk_booking', { p_id: id })
  return error ? errMsg(error) : null
}
