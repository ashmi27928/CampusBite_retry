import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { EmptyState } from './components/ui/EmptyState'
import { isConfigured } from './lib/supabase'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      {isConfigured ? (
        <App />
      ) : (
        <EmptyState
          title="Supabase is not set up"
          hint="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see the README), then restart or redeploy."
        />
      )}
    </ErrorBoundary>
  </React.StrictMode>
)
