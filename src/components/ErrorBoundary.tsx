import { Component, type ReactNode } from 'react'
import { STORAGE_KEY } from '@/contexts/CartContext'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="font-display text-2xl font-bold text-charcoal-900">Something went wrong</h1>
        <p className="text-brown-600">Reload the page. If it keeps happening, clear your cart too. Orders you placed are safe.</p>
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
      </main>
    )
  }
}
