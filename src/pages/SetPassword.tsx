import { useState, FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { useLang, tr } from '../i18n'
import LanguageSwitcher from '../components/LanguageSwitcher'

// Page ouverte par le lien d'invitation (ou de réinitialisation) : la personne choisit son mot de passe.
export default function SetPassword() {
  useLang()
  const { session, loading } = useAuth()
  const [pwd, setPwd] = useState(''); const [pwd2, setPwd2] = useState('')
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null)
    if (pwd.length < 8) return setError(tr('u.pwdShort'))
    if (pwd !== pwd2) return setError(tr('u.pwdMismatch'))
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pwd })
    if (error) { setBusy(false); return setError(error.message) }
    await supabase.rpc('mark_password_set')
    window.location.assign('/')   // recharge pour relire le profil
  }
  return <div className="grid min-h-screen place-items-center bg-gradient-to-b from-white to-brand-50 p-4">
    <div className="card w-full max-w-sm space-y-4 p-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-lg font-semibold tracking-tight"><span className="grid h-7 w-7 place-items-center rounded-lg bg-brand text-sm text-white">O</span>OfficeHub</div>
        <LanguageSwitcher /></div>
      {loading ? <p className="text-slate-500">{tr('c.loading')}</p>
        : !session ? <><p className="text-sm text-slate-700">{tr('u.linkInvalid')}</p><Link className="btn-primary block text-center" to="/login">{tr('u.backLogin')}</Link></>
        : <form onSubmit={submit} className="space-y-3">
          <h1 className="font-semibold">{tr('u.setTitle')}</h1>
          <input className="input" type="password" autoComplete="new-password" placeholder={tr('u.newPwd')} value={pwd} onChange={e => setPwd(e.target.value)} />
          <input className="input" type="password" autoComplete="new-password" placeholder={tr('u.confirmPwd')} value={pwd2} onChange={e => setPwd2(e.target.value)} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{tr('u.pwdSave')}</button></form>}
    </div></div>
}
