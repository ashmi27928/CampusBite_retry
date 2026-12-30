import { Component, type ReactNode } from 'react'
import { STORAGE_KEY } from '@/contexts/CartContext'
import { supabase } from '@/lib/supabase'

/** The page's code could not be downloaded. Each browser says it differently. */
const notLoaded = (error: unknown) => /dynamically imported module|importing a module|unable to preload/i.test(String(error))

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean; notLoaded: boolean }> {
  state = { failed: false, notLoaded: false }

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, notLoaded: notLoaded(error) }
  }

  componentDidCatch(error: unknown) {
    if (notLoaded(error)) return
    // Only saved for signed-in people. If it fails too, there is nobody left to tell
    void supabase.rpc('report_crash', { p_page: window.location.pathname, p_error: String(error) }).then(() => {}, () => {})
  }

  render() {
    if (!this.state.failed) return this.props.children

    if (this.state.notLoaded) {
      return (
        <div role="alert" className="flex min-h-[70svh] flex-col items-center justify-center gap-4 px-4 text-center">
          <h1 className="text-2xl">This page didn’t load</h1>
          <p className="max-w-md text-ink-soft">Check your internet connection, then reload. Your cart and orders are safe.</p>
          <button className="btn-primary" onClick={() => window.location.reload()}>Reload</button>
        </div>
      )
    }

    return (
      <div role="alert" className="flex min-h-[70svh] flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-2xl">Something went wrong</h1>
        <p className="max-w-md text-ink-soft">Reload the page. If it keeps happening, clear your cart too. Orders you placed are safe.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button className="btn-primary" onClick={() => window.location.reload()}>Reload</button>
          <button
            className="btn-outline"
            onClick={() => {
              localStorage.removeItem(STORAGE_KEY)
              window.location.reload()
            }}
          >
            Clear cart and reload
          </button>
        </div>
      </div>
    )
  }
}
