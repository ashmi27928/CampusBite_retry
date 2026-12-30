import { useInfiniteQuery } from '@tanstack/react-query'
import { PageHead } from '@/components/PageHead'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { formatPrice, formatTime, pickupParts } from '@/lib/utils'
import { getChanges, type Change } from '@/services/admin'

const names: Record<string, string> = {
  'profiles.role': 'Role',
  'profiles.outlet_id': 'Works at',
  'profiles.is_active': 'Can order',
  no_shows: 'Uncollected orders',
  'outlets.name': 'Name',
  'outlets.is_active': 'Accepting orders',
  'outlets.opening_time': 'Opens',
  'outlets.closing_time': 'Closes',
  'outlets.max_orders_per_slot': 'Orders for each pickup time',
  'outlets.closed_weekdays': 'Closed every week on',
  'outlets.closed_dates': 'Closed on',
  'outlets.fssai_licence': 'FSSAI licence',
  'menu_items.price': 'Price',
}

function readable(what: string, value: string | null) {
  if (value === null || value === '[]') return 'nothing'
  if (what === 'menu_items.price') return formatPrice(Number(value))
  if (what.endsWith('_time')) return formatTime(value)
  if (what === 'outlets.closed_weekdays') return (JSON.parse(value) as number[]).map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')
  if (what === 'outlets.closed_dates') return (JSON.parse(value) as string[]).join(', ')
  return { true: 'yes', false: 'no' }[value] ?? value
}

function ChangeRow({ change: c }: { change: Change }) {
  const { day, time, period } = pickupParts(c.created_at)
  const added = c.what === 'menu_items.price' && c.before === null
  const removed = c.what === 'menu_items.price' && c.after === null
  const about = c.what === 'menu_items.price' ? `${c.item}, ${c.outlet ?? 'deleted outlet'}` : c.what.startsWith('outlets.') ? c.outlet ?? 'Deleted outlet' : c.person ?? 'Deleted account'
  return (
    <li className="py-3">
      <p className="break-words font-semibold">{about}</p>
      <p className="break-words">{added ? `Added to the menu for ${readable(c.what, c.after)}` : removed ? `Deleted from the menu, was ${readable(c.what, c.before)}` : `${names[c.what] ?? c.what}: ${readable(c.what, c.before)} to ${readable(c.what, c.after)}`}</p>
      <p className="break-words text-sm text-ink-soft">{day}, {time} {period}, by {c.actor ?? 'the system or a deleted account'}</p>
    </li>
  )
}

export function AdminHistory() {
  const { data, isLoading, isLoadingError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['admin-changes'],
    queryFn: ({ pageParam }) => getChanges(pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => (last.length === 50 ? last[49].id : undefined),
  })
  if (isLoading) return <PageSkeleton />
  if (isLoadingError) return <ErrorState message={error.message} onRetry={() => refetch()} />
  const changes = data?.pages.flat() ?? []

  return (
    <>
      <PageHead title="History" className="max-w-2xl">
        <p>Changes to roles, blocks, outlets, prices and menu items. Nobody can edit this list in the app.</p>
      </PageHead>
      <div className="page max-w-2xl">
        {changes.length === 0
          ? <EmptyState title="No changes yet" hint="They appear here as people make them." />
          : <ul className="rows">{changes.map((c) => <ChangeRow key={c.id} change={c} />)}</ul>}
        {hasNextPage && <Button variant="outline" className="mt-4 w-full" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>Show older changes</Button>}
      </div>
    </>
  )
}
