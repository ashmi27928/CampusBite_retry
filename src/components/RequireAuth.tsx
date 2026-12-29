import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { ErrorState } from '@/components/ui/ErrorState'
import type { Role } from '@/types/database'

/** Page guard for navigation only; the database enforces access through RLS. */
export function RequireAuth({ role, children }: { role?: Role; children: React.ReactNode }) {
  const { user, profile, loading, profileError, retryProfile } = useAuth()
  const { pathname, search } = useLocation()

  if (!loading && !user) return <Navigate to="/login" replace state={{ from: pathname + search }} />
  if (profileError) return <ErrorState message="Could not load your profile." onRetry={retryProfile} />
  if (loading || !profile) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center pt-16">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    )
  }
  if (role && profile.role !== role) return <Navigate to="/" replace />
  return <>{children}</>
}
