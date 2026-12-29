import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { OutletPhoto } from '@/components/OutletCard'
import { OutletGrid } from '@/components/OutletGrid'
import { PageHead } from '@/components/PageHead'
import { SearchField } from '@/components/SearchField'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useFirstSlots, useOutlets } from '@/hooks/useOutlets'
import { groupOptions, matchesSearch } from '@/lib/menu'
import { dayInText, docsUrl, formatPrice, openingStatus, pickupParts } from '@/lib/utils'
import { getAllMenuItems } from '@/services/outlets'

const SHOWN = 5

const dishes = [
  { name: 'Biryani', photo: 'biryani' },
  { name: 'Samosa', photo: 'samosa' },
  { name: 'Coffee', photo: 'coffee' },
  { name: 'Pizza', photo: 'pizza' },
  { name: 'Momos', photo: 'momos' },
  { name: 'Burger', photo: 'burger' },
  { name: 'Pav Bhaji', photo: 'pavbhaji' },
  { name: 'Sandwich', photo: 'sandwich' },
  { name: 'Fries', photo: 'fries' },
  { name: 'Shakes', photo: 'shake' },
]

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

/** The soonest pickup on campus, or a plain note when nobody is taking orders. */
function NextPickup() {
  const outlets = useOutlets()
  const slots = useFirstSlots()
  if (outlets.isLoading || slots.isLoading) return <>Checking pickup times…</>
  const [next] = (outlets.data ?? [])
    .flatMap((outlet) => (slots.data?.[outlet.id] ? [{ outlet, at: slots.data[outlet.id] }] : []))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  if (next) {
    const { time, period, day } = pickupParts(next.at)
    return (
      <>
        Next pickup: <span className="font-semibold tabular-nums text-ink">{time} {period} {dayInText(day)}</span> at{' '}
        <Link to={`/outlets/${next.outlet.id}`} className="font-semibold text-primary-dark underline underline-offset-4">{next.outlet.name}</Link>
      </>
    )
  }
  // A failed request is not the same as every outlet being closed
  if (outlets.isError || slots.isError) return <>Pickup times didn’t load. You can still look around.</>
  return <>No outlet is taking orders right now. You can still read every menu.</>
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
        {search.trim() ? <DishResults search={search.trim()} /> : (
          <>
            <p role="status" className="text-ink-soft"><NextPickup /></p>
            <h2 className="mb-4 mt-6 text-xl">What do you feel like eating?</h2>
            {/* The row runs off the edge on phones, so it reads as scrollable */}
            <ul className="-mx-4 mb-8 flex gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:justify-between md:gap-2">
              {dishes.map(({ name, photo }) => (
                <li key={name} className="shrink-0">
                  <Link to={`/outlets?q=${encodeURIComponent(name)}`} className="group flex w-[4.75rem] flex-col items-center gap-2 text-center text-sm font-medium md:w-24 md:text-base">
                    <img
                      src={`/food/${photo}.webp`}
                      alt=""
                      width={208}
                      height={208}
                      className="aspect-square w-full rounded-full object-cover shadow-card transition-transform group-active:scale-95 motion-safe:group-hover:scale-105"
                    />
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
            <h2 className="mb-4 text-xl">Outlets on campus</h2>
            <OutletGrid />
            <p className="mt-10 text-sm text-ink-soft">
              Food photos are examples. <a href={docsUrl('photo-credits')} className="inline-block py-3 underline underline-offset-4">Photo credits</a>
            </p>
          </>
        )}
      </div>
    </>
  )
}
