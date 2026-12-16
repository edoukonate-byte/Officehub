import { tr } from '../i18n'
const tone: Record<string, string> = {
  new: 'bg-brand-100 text-brand-700', in_progress: 'bg-amber-50 text-amber-700', waiting: 'bg-slate-100 text-slate-700',
  resolved: 'bg-green-50 text-green-700', closed: 'bg-slate-200 text-slate-600',
  low: 'bg-slate-100 text-slate-600', medium: 'bg-brand-100 text-brand-700', high: 'bg-orange-50 text-orange-700', urgent: 'bg-red-50 text-red-700',
}
export default function Badge({ value }: { value: string }) {
  const k = 'e.' + value; const v = tr(k)
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone[value] ?? 'bg-slate-100'}`}>{v === k ? value.replace(/_/g, ' ') : v}</span>
}
