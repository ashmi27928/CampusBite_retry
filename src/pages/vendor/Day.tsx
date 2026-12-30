import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { PageHead } from '@/components/PageHead'
import { SearchField } from '@/components/SearchField'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { StaleNotice } from '@/components/ui/StaleNotice'
import { useAuth } from '@/contexts/AuthContext'
import { findOrders, getOrdersBetween } from '@/hooks/useOrders'
import { ordersCsv, toCook } from '@/lib/csv'
import { campusDate, dayLabel, dishNames, errorText, formatPrice, pickupParts } from '@/lib/utils'
import type { Order } from '@/types/database'

function OrderList({ orders }: { orders: Order[] }) {
  return (
    <ul className="rows">
      {orders.map((o) => {
        const { time, period, day } = pickupParts(o.scheduled_pickup_at)
        return (
          <li key={o.id}>
            <Link to={`/vendor/orders/${o.id}`} className="flex items-center justify-between gap-4 py-3 hover:underline">
              <span className="min-w-0">
                <span className="block font-semibold tabular-nums">{o.order_number}, {formatPrice(o.total_amount)}</span>
                <span className="block truncate">{dishNames(o)}</span>
                <span className="block text-sm text-ink-soft">{day}, {time} {period}</span>
              </span>
              <OrderStatusBadge status={o.order_status} />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** One day at the outlet: what to cook, what was sold, and every order. */
export function VendorDay() {
  const outletId = useAuth().profile?.outlet_id
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? campusDate()
  const [search, setSearch] = useState('')
  const number = search.trim()

  const day = useQuery({
    queryKey: ['orders', 'day', outletId, date],
    queryFn: () => getOrdersBetween(outletId!, date, date),
    enabled: !!outletId,
    refetchInterval: 5 * 60_000, // a whole day of orders is a lot to download
  })
  const found = useQuery({
    queryKey: ['orders', 'find', outletId, number],
    queryFn: () => findOrders(outletId!, number),
    enabled: !!outletId && number.length > 2,
  })
  const download = useMutation({
    mutationFn: async (days: number) => {
      const from = days === 1 ? date : campusDate(1 - days)
      const to = days === 1 ? date : campusDate()
      const url = URL.createObjectURL(new Blob([ordersCsv(await getOrdersBetween(outletId!, from, to))], { type: 'text/csv' }))
      Object.assign(document.createElement('a'), { href: url, download: `nomu-orders-${from}${from === to ? '' : `-to-${to}`}.csv` }).click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    },
  })

  if (!outletId) return <EmptyState title="No outlet assigned" hint="Ask the campus admin to assign you to an outlet." />

  const orders = day.data ?? []
  const collected = orders.filter((o) => o.order_status === 'COLLECTED')
  const cook = toCook(orders)
  const totals: [string, string | number][] = [
    ['Money at the counter', formatPrice(collected.reduce((sum, o) => sum + o.total_amount, 0))],
    ['Orders', orders.length],
    ['Collected', collected.length],
    ['Not collected', orders.filter((o) => o.order_status === 'UNCOLLECTED').length],
  ]

  return (
    <>
      <PageHead
        title="Sales"
        className="max-w-3xl"
        aside={
          <label className="flex items-center gap-3 font-medium">Day
            <input type="date" value={date} max={campusDate(6)} onChange={(e) => setParams(e.target.value ? { date: e.target.value } : {}, { replace: true })} className="input font-normal" />
          </label>
        }
      />
      <div className="page max-w-3xl space-y-8">
        {day.data && <StaleNotice query={day} />}
        <SearchField label="Find an order by its number" value={search} onChange={(e) => setSearch(e.target.value)} />

        {number.length > 2 ? (
          found.isLoadingError ? <ErrorState message={found.error.message} onRetry={() => found.refetch()} />
          : found.isLoading ? <div role="status" aria-label="Searching"><Skeleton className="h-24" /></div>
          : found.data?.length ? <OrderList orders={found.data} />
          : <EmptyState title="No order with that number" hint="Order numbers start with NM-." />
        ) : day.isLoadingError ? <ErrorState message={day.error.message} onRetry={() => day.refetch()} />
        : day.isLoading ? <div role="status" aria-label="Loading the day"><Skeleton className="h-48" /></div>
        : (
          <>
            <section>
              <h2 className="sr-only">Totals</h2>
              <dl className="card grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
                {totals.map(([label, value]) => (
                  <div key={label} className="flex flex-col-reverse justify-end">
                    <dt className="text-sm text-ink-soft">{label}</dt>
                    <dd className="text-2xl font-bold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {cook.length > 0 && (
              <section>
                <h2 className="mb-3 text-xl">Still to cook</h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {cook.map(({ at, dishes }) => {
                    const { time, period } = pickupParts(at)
                    return (
                      <li key={at} className="card">
                        <h3 className="mb-2 text-lg font-bold tabular-nums">{time} {period}</h3>
                        <ul className="space-y-1">
                          {dishes.map(([name, quantity]) => (
                            <li key={name} className="flex gap-3">
                              <span className="w-7 shrink-0 text-right font-semibold tabular-nums">{quantity}</span>
                              <span className="min-w-0 break-words">{name}</span>
                            </li>
                          ))}
                        </ul>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}

            <section>
              <h2 className="mb-2 text-xl">Orders for {dayLabel(date).replace(/^To/, 'to')}</h2>
              {orders.length ? <OrderList orders={orders} /> : <p className="text-ink-soft">No orders for this day.</p>}
            </section>

            <section>
              <h2 className="mb-1 text-xl">Download</h2>
              <p className="mb-3 text-ink-soft">A file for Excel or Google Sheets, without student names.</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={download.isPending || orders.length === 0} onClick={() => download.mutate(1)}>This day</Button>
                <Button variant="outline" disabled={download.isPending} onClick={() => download.mutate(30)}>Last 30 days</Button>
              </div>
              {download.error && <p role="alert" className="mt-3 text-red-700">{errorText(download.error)}</p>}
            </section>
          </>
        )}
      </div>
    </>
  )
}
