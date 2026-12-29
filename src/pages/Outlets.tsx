import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { OutletPhoto } from '@/components/OutletCard'
import { OutletGrid } from '@/components/OutletGrid'
import { PageHead } from '@/components/PageHead'
import { SearchField } from '@/components/SearchField'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useOutlets } from '@/hooks/useOutlets'
import { groupOptions, matchesSearch } from '@/lib/menu'
import { formatPrice, openingStatus } from '@/lib/utils'
import { getAllMenuItems } from '@/services/outlets'

const SHOWN = 5

function DishResults({ search }: { search: string }) {
  const outlets = useOutlets()
  const items = useQuery({ queryKey: ['menu-items', 'all'], queryFn: getAllMenuItems, staleTime: 5 * 60_000 })

  if (outlets.isLoading || items.isLoading) return <div role="status" aria-label="Searching"><Skeleton className="h-48" /></div>
  const failed = [outlets, items].find((query) => query.isLoadingError)
  if (failed) return <ErrorState message={failed.error!.message} onRetry={() => failed.refetch()} />

  const found = (items.data ?? []).filter((item) => matchesSearch(item, search))
  const results = (outlets.data ?? [])
    .map((outlet) => ({ outlet, dishes: groupOptions(found.filter((item) => item.outlet_id === outlet.id)) }))
    .filter(({ dishes }) => dishes.length > 0)

  if (results.length === 0) return <EmptyState title="No dishes found" hint="Try a shorter word, or clear the search to see every outlet." />

  return (
    <div className="grid items-start gap-5 md:grid-cols-2">
      {results.map(({ outlet, dishes }) => (
        <article key={outlet.id} className="card">
          <div className="mb-2 flex items-center gap-3">
            <OutletPhoto outlet={outlet} className="h-14 w-14 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <h2 className="text-lg">{outlet.name}</h2>
              <p className="text-sm text-ink-soft">{openingStatus(outlet)}</p>
            </div>
          </div>
          <ul className="divide-y divide-line">
            {dishes.slice(0, SHOWN).map((dish) => (
              <li key={dish.name} className="flex justify-between gap-4 py-2.5">
                <span className="min-w-0 break-words">{dish.name}</span>
                <span className="shrink-0 font-medium tabular-nums">{dish.options.length > 1 && 'from '}{formatPrice(dish.options[0].item.price)}</span>
              </li>
            ))}
          </ul>
          <Link to={`/outlets/${outlet.id}?q=${encodeURIComponent(search)}`} className="btn-outline mt-3 w-full">
            {dishes.length > SHOWN ? `See all ${dishes.length} at ${outlet.name}` : `Open ${outlet.name}`}
          </Link>
        </article>
      ))}
    </div>
  )
}

export default function Outlets() {
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  return (
    <>
      <PageHead title="Outlets">
        <SearchField
          label="Search for a dish"
          className="mt-2 w-[26rem] max-w-full"
          value={search}
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
        />
      </PageHead>
      <div className="page">
        {search.trim() ? <DishResults search={search.trim()} /> : <OutletGrid />}
      </div>
    </>
  )
}
