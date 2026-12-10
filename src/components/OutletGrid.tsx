import { OutletCard } from '@/components/OutletCard'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { useOutlets } from '@/hooks/useOutlets'

export function OutletGrid({ limit }: { limit?: number }) {
  const { data, isLoading, isError, error, refetch } = useOutlets()
  const outlets = data ?? []

  if (isLoading) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-80" />
        ))}
      </div>
    )
  }

  if (isError) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />
  }

  const display = limit ? outlets.slice(0, limit) : outlets

  if (display.length === 0) {
    return <EmptyState title="No outlets yet" hint="Outlets added by the campus admin will appear here." />
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {display.map((outlet) => (
        <OutletCard key={outlet.id} outlet={outlet} />
      ))}
    </div>
  )
}
