import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Plate } from '@/components/Plate'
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
    <div className="page flex max-w-sm flex-col gap-6 md:pt-16">
      <Plate filled={4} className="w-40" />
      <div>
        <h1 className="text-4xl">Sign in to order</h1>
        <p className="mt-2 text-lg text-ink-soft">Use your college Google account. No password needed.</p>
      </div>
      {error && <p role="alert" className="card text-red-700">{error}</p>}
      <button onClick={handleSignIn} disabled={loading || redirecting} className="btn-primary min-h-12 text-lg">
        {redirecting ? 'Opening Google…' : 'Continue with Google'}
      </button>
    </div>
  )
}
