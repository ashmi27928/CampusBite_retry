import { useQuery } from '@tanstack/react-query'
import { PageHead } from '@/components/PageHead'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { pickupParts } from '@/lib/utils'
import { getCrashes } from '@/services/admin'

export function AdminProblems() {
  const { data, isLoading, isLoadingError, error, refetch } = useQuery({ queryKey: ['crashes'], queryFn: getCrashes })
  if (isLoading) return <PageSkeleton />
  if (isLoadingError) return <ErrorState message={error.message} onRetry={() => refetch()} />

  return (
    <>
      <PageHead title="Problems" className="max-w-2xl">
        <p>Pages that crashed for signed-in people in the last 30 days. It doesn’t say who.</p>
      </PageHead>
      <div className="page max-w-2xl">
        {!data?.length ? <EmptyState title="No crashes" hint="If a page breaks for someone, it shows up here." /> : (
          <ul className="rows">
            {data.map((c) => {
              const { day, time, period } = pickupParts(c.last_seen)
              return (
                <li key={c.page + c.error} className="py-3">
                  <p className="break-all font-semibold">{c.page}</p>
                  <p className="break-words">{c.error}</p>
                  <p className="text-sm text-ink-soft">{c.times} {c.times === 1 ? 'time' : 'times'}, last {day}, {time} {period}</p>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </>
  )
}
