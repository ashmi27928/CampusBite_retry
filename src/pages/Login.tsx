import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { BigTime } from '@/components/BigTime'
import { useAuth } from '@/contexts/AuthContext'
import { docsUrl, errorText } from '@/lib/utils'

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

  useEffect(() => {
    // Going back from Google can show this page as it was left, with the button still off
    const reset = (e: PageTransitionEvent) => { if (e.persisted) setRedirecting(false) }
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])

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
      <div className="flex flex-col items-center justify-center gap-6 overflow-hidden bg-wash px-4 py-12 text-center md:gap-10">
        <BigTime className="[--digit:min(22vw,9rem)] md:[--digit:min(11.5vw,13rem)]" />
        <p className="text-2xl font-extrabold leading-tight tracking-tight md:text-4xl">Order for 1:00. <br />Walk in at 1:00.</p>
      </div>
      <div className="flex flex-col justify-center gap-5 px-4 py-10 md:px-16">
        <div>
          <h1 className="text-2xl md:text-3xl">Sign up or log in</h1>
          <p className="mt-1.5 text-ink-soft">Use your college Google account. The first time, we make your Nomu account for you.</p>
        </div>
        {error && <p role="alert" className="card text-red-700">{error}</p>}
        <button onClick={handleSignIn} disabled={loading || redirecting} className="btn-primary max-w-sm">
          {redirecting ? 'Opening Google…' : 'Continue with Google'}
        </button>
        <p className="max-w-sm text-sm text-ink-soft">Only <span className="font-semibold text-ink">@srmap.edu.in</span> accounts work, plus vendors the campus admin has added.</p>
        <p className="max-w-sm text-sm text-ink-soft">By continuing you agree to the <a className="underline underline-offset-4" href={docsUrl('terms')}>Terms</a>. The <a className="underline underline-offset-4" href={docsUrl('privacy')}>Privacy page</a> says what Nomu stores and who sees it.</p>
      </div>
    </div>
  )
}
