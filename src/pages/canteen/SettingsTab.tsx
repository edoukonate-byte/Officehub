import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { tr } from '../../i18n'

export default function SettingsTab() {
  const [f, setF] = useState({ cutoff: '10:00', subsidy: '500', paused: false, message: '', tz: 'Africa/Dakar' })
  const [error, setError] = useState<string | null>(null); const [ok, setOk] = useState(false); const [loading, setLoading] = useState(true)
  useEffect(() => { supabase.from('canteen_settings').select('*').eq('id', 1).single().then(({ data, error }) => {
    if (error) setError(error.message)
    else if (data) setF({ cutoff: String(data.cutoff_time).slice(0, 5), subsidy: String(data.subsidy_xof), paused: data.orders_paused, message: data.pause_message ?? '', tz: data.timezone })
    setLoading(false) }) }, [])
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null); setOk(false)
    const subsidy = Number(f.subsidy)
    if (!f.cutoff || !Number.isInteger(subsidy) || subsidy < 0 || subsidy > 50000) return setError(tr('k.errSettings'))
    const { error } = await supabase.from('canteen_settings').update({ cutoff_time: f.cutoff, subsidy_xof: subsidy, orders_paused: f.paused, pause_message: f.message.trim() || null }).eq('id', 1)
    if (error) setError(error.message); else setOk(true)
  }
  if (loading) return <p className="text-slate-500">{tr('c.loading')}</p>
  return <form onSubmit={submit} className="card max-w-lg space-y-4 p-5">
    <label className="block text-sm text-slate-600">{tr('k.cutoff')}<input type="time" className="input mt-1 w-40" value={f.cutoff} onChange={e => setF({ ...f, cutoff: e.target.value })} />
      <span className="mt-1 block text-xs text-slate-400">{tr('k.cutoffHelp')} {tr('k.timezone')} : {f.tz}</span></label>
    <label className="block text-sm text-slate-600">{tr('k.subsidyField')}<input type="number" min={0} max={50000} step={1} className="input mt-1 w-40" value={f.subsidy} onChange={e => setF({ ...f, subsidy: e.target.value })} /></label>
    <label className="block text-sm"><input type="checkbox" checked={f.paused} onChange={e => setF({ ...f, paused: e.target.checked })} /> {tr('k.pause')}</label>
    {f.paused && <input className="input" maxLength={240} placeholder={tr('k.pauseMsg')} value={f.message} onChange={e => setF({ ...f, message: e.target.value })} />}
    {error && <p className="text-sm text-red-600">{error}</p>}{ok && <p className="text-sm text-green-700">{tr('k.saved')}</p>}
    <button className="btn-primary">{tr('c.save')}</button>
  </form>
}
