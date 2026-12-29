import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Burner } from '@/components/Burner'
import { errorText } from '@/lib/utils'

// Google sends sign-in errors back in the URL; read them before supabase-js cleans it up
const returnedWithError = /[?#&]error=/.test(window.location.search + window.location.hash)
const NEXT_KEY = 'nomu_next'

export function Login() {
  const { user, loading, signIn } = useAuth()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [error, setError] = useState(
    returnedWithError ? 'Sign-in failed. Use your @srmap.edu.in account. Vendors must be added by the campus admin first.' : ''
  )
  const [redirecting, setRedirecting] = useState(false)

  if (!loading && user) return <Navigate to={sessionStorage.getItem(NEXT_KEY) ?? '/outlets'} replace />

  const handleSignIn = async () => {
    setError('')
    setRedirecting(true)
    // Router state does not survive the trip to Google. After a failed attempt, keep the page saved the first time.
    if (from || !returnedWithError) sessionStorage.setItem(NEXT_KEY, from ?? '/outlets')
    const { error: err } = await signIn()
    if (err) {
      setError(errorText(err))
      setRedirecting(false)
    }
  }

  return (
    <div className="grid min-h-[calc(100svh-7.5rem-env(safe-area-inset-bottom))] grid-rows-[1fr_auto] md:min-h-[calc(100svh-4rem)] md:grid-cols-2 md:grid-rows-1">
      <div className="grid place-items-center overflow-hidden bg-primary p-4">
        {/* One pilot flame. The rest light when you go to Google */}
        <Burner lit={redirecting ? 60 : 1} className="w-60 max-w-full text-primary-pale md:w-[30rem]">
          <span aria-hidden className="font-display text-4xl font-black tracking-tight [font-stretch:125%] md:text-7xl">nomu</span>
        </Burner>
      </div>
      <div className="flex flex-col justify-center gap-6 px-4 py-10 md:px-16">
        <div>
          <h1 className="text-4xl md:text-6xl">Sign in to order</h1>
          <p className="mt-3 text-lg text-ink-soft">Use your college Google account. You don’t need a new password.</p>
        </div>
        {error && <p role="alert" className="card text-red-700">{error}</p>}
        <button onClick={handleSignIn} disabled={loading || redirecting} className="btn-primary min-h-14 max-w-sm text-lg">
          {redirecting ? 'Opening Google…' : 'Continue with Google'}
        </button>
      </div>
    </div>
  )
}
