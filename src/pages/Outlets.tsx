import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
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
    <div className="rows">
      {results.map(({ outlet, dishes }) => (
        <article key={outlet.id} className="gap-10 py-6 md:grid md:grid-cols-2 md:py-8">
          <div className="mb-4 min-w-0">
            <h2 className="text-3xl md:text-5xl">{outlet.name}</h2>
            <p className="mt-2 text-ink-soft">{openingStatus(outlet)}</p>
          </div>
          <div className="min-w-0">
          <ul className="divide-y divide-line">
            {dishes.slice(0, SHOWN).map((dish) => (
              <li key={dish.name} className="flex justify-between gap-4 py-2 text-lg">
                <span className="min-w-0 break-words">{dish.name}</span>
                <span className="shrink-0 font-semibold tabular-nums">{dish.options.length > 1 && 'from '}{formatPrice(dish.options[0].item.price)}</span>
              </li>
            ))}
          </ul>
          <Link to={`/outlets/${outlet.id}?q=${encodeURIComponent(search)}`} className="btn-outline mt-3 w-full">
            {dishes.length > SHOWN ? `See all ${dishes.length} at ${outlet.name}` : `Open ${outlet.name}`}
          </Link>
          </div>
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
          className="w-[26rem] max-w-full"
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
