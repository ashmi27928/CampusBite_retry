import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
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
    <div className="grid min-h-[calc(100svh-3.5rem)] grid-rows-[1fr_auto] md:min-h-[calc(100svh-4rem)] md:grid-cols-2 md:grid-rows-1">
      <div className="relative overflow-hidden bg-primary-pale">
        <img src="/food/pizza-plate.webp" alt="" width={520} height={520} className="absolute -left-10 top-1/2 w-60 -translate-y-1/2 drop-shadow-xl md:left-[8%] md:top-[36%] md:w-96" />
        <img src="/food/momos-plate.webp" alt="" width={520} height={520} className="absolute -right-6 top-[58%] w-44 -translate-y-1/2 drop-shadow-xl md:right-[8%] md:top-[74%] md:w-64" />
      </div>
      <div className="flex flex-col justify-center gap-5 px-4 py-10 md:px-16">
        <div>
          <h1 className="text-2xl md:text-3xl">Sign up or log in</h1>
          <p className="mt-1.5 text-ink-soft">Both use your @srmap.edu.in Google account. The first time, we make your Nomu account for you.</p>
        </div>
        {error && <p role="alert" className="card text-red-700">{error}</p>}
        <button onClick={handleSignIn} disabled={loading || redirecting} className="btn-primary max-w-sm">
          {redirecting ? 'Opening Google…' : 'Continue with Google'}
        </button>
      </div>
    </div>
  )
}
