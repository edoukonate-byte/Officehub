export const CATEGORIES = ['facilities','it_support','supplies','cleaning','security','events','workplace_assistance','other'] as const
export const STATUSES = ['new','in_progress','waiting','resolved','closed'] as const
export const PRIORITIES = ['low','medium','high','urgent'] as const
export interface RequestRow {
  id: string; ref: number; requester_id: string; category: string; title: string; description: string
  priority: string; status: string; due_date: string | null; contacted_note: string | null; equipment_id: string | null
  created_at: string; profiles?: { full_name: string } | null
}
import { tr } from '../../i18n'
export const label = (s: string) => { const k = 'e.' + s; const v = tr(k); return v === k ? s.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase()) : v }
