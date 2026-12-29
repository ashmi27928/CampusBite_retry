import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import type { Role } from '@/types/database'

/** Page guard for navigation only; the database enforces access through RLS. */
export function RequireAuth({ role, children }: { role?: Role; children: React.ReactNode }) {
  const { user, profile, loading, profileError, retryProfile } = useAuth()
  const { pathname, search } = useLocation()

  if (!loading && !user) return <Navigate to="/login" replace state={{ from: pathname + search }} />
  if (profileError) return <ErrorState message="Check your connection and try again." onRetry={retryProfile} />
  if (loading || !profile) return <PageSkeleton />
  if (role && profile.role !== role) return <Navigate to="/" replace />
  return <>{children}</>
}
