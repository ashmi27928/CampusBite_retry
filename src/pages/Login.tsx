import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'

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
      setError(err.message)
      setRedirecting(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-cream-50 px-4 py-12">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-sm border border-brown-600/10 text-center">
        <h1 className="font-display text-2xl font-bold text-charcoal-900">Sign in to order</h1>
        <p className="text-brown-500 mt-2 mb-8">Use your college Google account. No password needed.</p>
        {error && (
          <div role="alert" className="mb-4 rounded-lg bg-red-500/10 p-3 text-red-600 text-sm border border-red-500/20">
            {error}
          </div>
        )}
        <button onClick={handleSignIn} disabled={loading || redirecting} className="w-full btn-primary disabled:opacity-70">
          {redirecting ? 'Opening Google...' : 'Continue with Google'}
        </button>
      </div>
    </div>
  )
}
