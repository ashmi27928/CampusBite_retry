import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { Profile, Role } from '@/types/database'

export const SIGN_OUT_EVENT = 'campusbite:signout'

interface AuthContextType {
  user: User | null
  session: Session | null
  profile: Profile | null
  role: Role | null
  loading: boolean
  profileError: boolean
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>
  signUp: (email: string, password: string, fullName: string, studentId: string) => Promise<{ error: Error | null }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
  retryProfile: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [initialised, setInitialised] = useState(false)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState(false)
  const manualSignOut = useRef(false)
  const wantedProfileFor = useRef<string | null>(null)

  const clearLocalState = useCallback(() => {
    wantedProfileFor.current = null
    setUser(null)
    setSession(null)
    setProfile(null)
    setProfileError(false)
    setProfileLoading(false)
    qc.clear()
    window.dispatchEvent(new Event(SIGN_OUT_EVENT))
  }, [qc])

  const loadProfile = useCallback(async (userId: string) => {
    wantedProfileFor.current = userId
    setProfileLoading(true)
    setProfileError(false)
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
    if (wantedProfileFor.current !== userId) return
    setProfileLoading(false)
    if (error || !data) {
      console.error('profile fetch failed', error?.message ?? 'no profile row')
      setProfileError(true)
      return
    }
    setProfile(data as Profile)
  }, [])

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT' || !next) {
        const expected = manualSignOut.current
        manualSignOut.current = false
        if (!expected && event === 'SIGNED_OUT') {
          // no toast import here to keep it dependency-light
        }
        clearLocalState()
        setInitialised(true)
        return
      }
      setSession(next)
      setUser((prev) => (prev?.id === next.user.id ? prev : next.user))
      if (wantedProfileFor.current !== next.user.id) {
        setProfile(null)
        setTimeout(() => {
          void loadProfile(next.user.id).finally(() => setInitialised(true))
        }, 0)
      } else {
        setInitialised(true)
      }
    })
    return () => subscription.unsubscribe()
  }, [clearLocalState, loadProfile])

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error as Error | null }
  }

  async function signUp(email: string, password: string, fullName: string, studentId: string) {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: { full_name: fullName, student_id: studentId },
      },
    })
    return { error: error as Error | null }
  }

  async function signOut() {
    manualSignOut.current = true
    await supabase.auth.signOut({ scope: 'local' })
    clearLocalState()
  }

  const refreshProfile = useCallback(async () => { if (user) await loadProfile(user.id) }, [user, loadProfile])
  const retryProfile = useCallback(() => { if (user) void loadProfile(user.id) }, [user, loadProfile])

  const value: AuthContextType = {
    user,
    session,
    profile,
    role: profile?.role ?? null,
    loading: !initialised || (!!user && !profile && profileLoading && !profileError),
    profileError,
    signIn,
    signUp,
    signOut,
    refreshProfile,
    retryProfile,
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
