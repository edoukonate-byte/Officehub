import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useLang, tr } from '../i18n'
import LanguageSwitcher from '../components/LanguageSwitcher'

export default function Login() {
  useLang()
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null); const nav = useNavigate()
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setError(error.message); else nav('/')
  }
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-b from-white to-brand-50 p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-lg font-semibold tracking-tight"><span className="grid h-7 w-7 place-items-center rounded-lg bg-brand text-sm text-white">O</span>OfficeHub</div>
          <LanguageSwitcher /></div>
        <input className="input" type="email" required placeholder={tr('c.email')} value={email} onChange={e => setEmail(e.target.value)} />
        <input className="input" type="password" required placeholder={tr('c.password')} value={password} onChange={e => setPassword(e.target.value)} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="btn-primary w-full">{tr('c.signIn')}</button>
      </form>
    </div>
  )
}
