import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { FoodTile } from '@/components/Food'
import { errorText } from '@/lib/utils'

// Google sends sign-in errors back in the URL; read them before supabase-js cleans it up
const returnedWithError = /[?#&]error=/.test(window.location.search + window.location.hash)
const NEXT_KEY = 'campusbite_next'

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
    <div className="grid min-h-[calc(100svh-7.5rem-env(safe-area-inset-bottom))] grid-rows-[1fr_auto] bg-mango text-primary md:min-h-[calc(100svh-4rem)] md:grid-cols-2 md:grid-rows-1">
      <div className="mx-auto grid w-full max-w-md grid-cols-3 content-center gap-3 p-6" aria-hidden>
        {(['samosa', 'coffee', 'pizza', 'momos', 'biryani', 'shake'] as const).map((kind) => (
          <FoodTile key={kind} kind={kind} className="aspect-square w-full rounded-2xl" />
        ))}
      </div>
      <div className="flex flex-col justify-center gap-6 bg-white px-6 py-10 text-ink max-md:rounded-t-3xl md:px-16">
      <div>
        <h1 className="text-5xl md:text-6xl">Sign in to order</h1>
        <p className="mt-2 text-lg text-ink-soft">Use your college Google account. No password needed.</p>
      </div>
      {error && <p role="alert" className="card text-red-700">{error}</p>}
      <button onClick={handleSignIn} disabled={loading || redirecting} className="btn-primary min-h-14 max-w-sm text-lg">
        {redirecting ? 'Opening Google…' : 'Continue with Google'}
      </button>
      </div>
    </div>
  )
}
