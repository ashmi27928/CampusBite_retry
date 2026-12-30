import { OutletCard } from '@/components/OutletCard'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { useFirstSlots, useOutlets } from '@/hooks/useOutlets'

const grid = 'grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-4'

/** Every outlet, soonest pickup first. */
export function OutletGrid() {
  const { data: outlets = [], isLoading, isLoadingError, error, refetch } = useOutlets()
  const { data: firstSlots, isLoading: slotsLoading } = useFirstSlots()

  if (isLoading || slotsLoading) {
    return (
      <div role="status" aria-label="Loading outlets" className={grid}>
        {[0, 1, 2, 3].map((i) => <div key={i}><Skeleton className="aspect-[5/3]" /><Skeleton className="mt-3 h-20" /></div>)}
      </div>
    )
  }
  if (isLoadingError) return <ErrorState message={error.message} onRetry={() => refetch()} />
  if (outlets.length === 0) return <EmptyState title="No outlets yet" hint="Outlets added by the campus admin will appear here." />

  const soonest = (id: string) => (firstSlots?.[id] ? Date.parse(firstSlots[id]) : Number.MAX_SAFE_INTEGER)
  return (
    <div className={grid}>
      {[...outlets].sort((a, b) => soonest(a.id) - soonest(b.id)).map((outlet) => (
        <OutletCard key={outlet.id} outlet={outlet} firstSlot={firstSlots?.[outlet.id]} />
      ))}
    </div>
  )
}
