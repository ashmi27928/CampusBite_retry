import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { turnOffPush } from '@/services/push'
import type { Profile, Role } from '@/types/database'

export const SIGN_OUT_EVENT = 'nomu:signout'

interface AuthContextType {
  user: User | null
  session: Session | null
  profile: Profile | null
  role: Role | null
  loading: boolean
  profileError: boolean
  signIn: () => Promise<{ error: Error | null }>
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
        // Guests also land here on page load; clearing then would cancel their in-flight queries
        if (event === 'SIGNED_OUT') clearLocalState()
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

  async function signIn() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/login`,
        queryParams: { prompt: 'select_account' }, // students often have a personal account signed in too
      },
    })
    return { error: error as Error | null }
  }

  async function signOut() {
    // Or the next person on this phone gets your messages. A bad connection must not stop you signing out
    await Promise.race([turnOffPush().catch(console.error), new Promise((resolve) => setTimeout(resolve, 3000))])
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
