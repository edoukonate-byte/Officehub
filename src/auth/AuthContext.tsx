import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

type Role = 'employee' | 'office_manager'
interface Ctx { session: Session | null; role: Role | null; fullName: string; loading: boolean }
const AuthCtx = createContext<Ctx>({ session: null, role: null, fullName: '', loading: true })
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [role, setRole] = useState<Role | null>(null)
  const [fullName, setFullName] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setRole(null); setLoading(false); return }
    // The role comes from the database (profiles + roles), never from the client.
    supabase.from('profiles').select('full_name, roles(code)').eq('id', session.user.id).single()
      .then(({ data }) => {
        setRole((data as any)?.roles?.code ?? 'employee')
        setFullName((data as any)?.full_name ?? '')
        setLoading(false)
      })
  }, [session])

  return <AuthCtx.Provider value={{ session, role, fullName, loading }}>{children}</AuthCtx.Provider>
}
