import { useCallback, useEffect, useState, FormEvent } from 'react'
import { supabase, formatDate } from '../../lib/supabase'
import { tr } from '../../i18n'

interface U { id: string; full_name: string; email: string; role: string; status: 'active' | 'invited' | 'disabled'; last_sign_in_at: string | null; is_me: boolean }
const STATUS_STYLE = { active: 'bg-emerald-100 text-emerald-700', invited: 'bg-amber-100 text-amber-700', disabled: 'bg-slate-200 text-slate-600' }

// La création de comptes et les changements de rôle passent par la fonction serveur « admin-users » (réservée à l'Office Manager).
async function call(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('admin-users', { body })
  if (error) {
    let msg = error.message; try { msg = (await (error as any).context?.json?.())?.error ?? msg } catch { /* ignore */ }
    throw new Error(msg)
  }
  return data
}

export default function UsersPage() {
  const [users, setUsers] = useState<U[]>([]); const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null)
  const [f, setF] = useState({ full_name: '', email: '', role: 'employee' }); const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try { setUsers((await call({ action: 'list' })).users as U[]) } catch (e: any) { setError(tr('u.errAction', { msg: e.message })) }
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  async function act(body: Record<string, unknown>, success?: string) {
    setError(null); setOk(null)
    try { await call(body); if (success) setOk(success); await load() } catch (e: any) { setError(tr('u.errAction', { msg: e.message })) }
  }
  async function invite(e: FormEvent) {
    e.preventDefault(); setError(null); setOk(null)
    if (f.full_name.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setError(tr('u.errInput'))
    setBusy(true)
    await act({ action: 'invite', ...f, email: f.email.trim(), full_name: f.full_name.trim(), redirectTo: `${window.location.origin}/set-password` }, tr('u.sent', { email: f.email.trim() }))
    setBusy(false); setF({ full_name: '', email: '', role: 'employee' })
  }
  const roleLabel = (r: string) => r === 'office_manager' ? tr('u.roleOM') : tr('u.roleEmployee')
  const statusLabel = (s: U['status']) => s === 'active' ? tr('u.statusActive') : s === 'invited' ? tr('u.statusInvited') : tr('u.statusDisabled')

  return <div className="mx-auto max-w-5xl space-y-5">
    <h1 className="text-xl font-semibold text-brand">{tr('u.nav')}</h1>
    <form onSubmit={invite} className="card space-y-3 p-4">
      <div className="font-medium">{tr('u.invite')}</div>
      <div className="grid gap-2 md:grid-cols-4">
        <input className="input" placeholder={tr('u.fullName')} value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} />
        <input className="input" type="email" placeholder={tr('c.email')} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
        <select className="input" aria-label={tr('u.role')} value={f.role} onChange={e => setF({ ...f, role: e.target.value })}>
          <option value="employee">{tr('u.roleEmployee')}</option><option value="office_manager">{tr('u.roleOM')}</option></select>
        <button className="btn-primary" disabled={busy}>{tr('u.send')}</button></div>
      <p className="text-xs text-slate-500">{tr('u.hint')}</p>
    </form>
    {error && <p className="text-sm text-red-600">{error}</p>}
    {ok && <p className="text-sm text-emerald-700">{ok}</p>}
    <div className="overflow-x-auto card">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-slate-500"><tr><th className="p-3">{tr('u.fullName')}</th><th>{tr('c.email')}</th><th>{tr('u.role')}</th><th>{tr('c.status')}</th><th>{tr('u.lastSignIn')}</th><th /></tr></thead>
        <tbody>{loading ? <tr><td className="p-6 text-slate-500" colSpan={6}>{tr('c.loading')}</td></tr>
          : users.length === 0 ? <tr><td className="p-6 text-slate-500" colSpan={6}>{tr('u.empty')}</td></tr>
          : users.map(u => <tr key={u.id} className="border-t">
            <td className="p-3 font-medium">{u.full_name} {u.is_me && <span className="text-xs font-normal text-slate-400">{tr('u.you')}</span>}</td>
            <td className="text-slate-600">{u.email}</td>
            <td>{u.is_me ? roleLabel(u.role) : <select className="input w-40" value={u.role} onChange={e => act({ action: 'set_role', user_id: u.id, role: e.target.value })}>
              <option value="employee">{tr('u.roleEmployee')}</option><option value="office_manager">{tr('u.roleOM')}</option></select>}</td>
            <td><span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[u.status]}`}>{statusLabel(u.status)}</span></td>
            <td className="text-slate-500">{u.last_sign_in_at ? formatDate(u.last_sign_in_at) : tr('u.never')}</td>
            <td className="space-x-2 whitespace-nowrap pr-3 text-right">
              {u.status === 'invited' && <button className="btn" onClick={() => act({ action: 'resend', user_id: u.id, redirectTo: `${window.location.origin}/set-password` }, tr('u.resent'))}>{tr('u.resend')}</button>}
              {!u.is_me && (u.status === 'disabled'
                ? <button className="btn" onClick={() => act({ action: 'set_active', user_id: u.id, active: true })}>{tr('u.enable')}</button>
                : <button className="btn" onClick={() => window.confirm(tr('u.confirmDisable')) && act({ action: 'set_active', user_id: u.id, active: false })}>{tr('u.disable')}</button>)}</td></tr>)}</tbody>
      </table></div>
  </div>
}
