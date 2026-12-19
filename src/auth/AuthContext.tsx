import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

type Role = 'employee' | 'office_manager'
interface Ctx { session: Session | null; role: Role | null; fullName: string; mustSetPassword: boolean; loading: boolean }
const AuthCtx = createContext<Ctx>({ session: null, role: null, fullName: '', mustSetPassword: false, loading: true })
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [booting, setBooting] = useState(true)   // true tant que la session (stockée ou issue d'un lien) n'est pas lue
  const [role, setRole] = useState<Role | null>(null)
  const [fullName, setFullName] = useState('')
  const [mustSetPassword, setMust] = useState(false)
  const [profileLoading, setProfileLoading] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setBooting(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (booting) return
    if (!session) { setRole(null); setMust(false); setProfileLoading(false); return }
    setProfileLoading(true)
    // The role comes from the database (profiles + roles), never from the client.
    supabase.from('profiles').select('full_name, must_set_password, roles(code)').eq('id', session.user.id).single()
      .then(({ data }) => {
        setRole((data as any)?.roles?.code ?? 'employee')
        setFullName((data as any)?.full_name ?? '')
        setMust(!!(data as any)?.must_set_password)
        setProfileLoading(false)
      })
  }, [session, booting])

  return <AuthCtx.Provider value={{ session, role, fullName, mustSetPassword, loading: booting || profileLoading }}>{children}</AuthCtx.Provider>
}
