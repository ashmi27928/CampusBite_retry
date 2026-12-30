import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { ACTIVE_STATUSES, useOrders } from '@/hooks/useOrders'
import { dishNames, formatPrice, pickupParts } from '@/lib/utils'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { OrderCard, OrderSteps, PickupTime } from '@/components/OrderCard'
import { PageHead } from '@/components/PageHead'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { StaleNotice } from '@/components/ui/StaleNotice'

export function StudentOrders() {
  const { profile } = useAuth()
  const query = useOrders(profile?.id)
  const { data: orders = [], isLoading, isLoadingError, isFetching, error, refetch } = query

  if (isLoading) return <PageSkeleton />
  if (isLoadingError) return <ErrorState message={error.message} onRetry={() => refetch()} />

  if (orders.length === 0) {
    return (
      <EmptyState photo="biryani" title="No orders yet" hint="Your orders and their QR codes will appear here.">
        <Button asChild><Link to="/outlets">See outlets</Link></Button>
      </EmptyState>
    )
  }

  const active = orders.filter((o) => ACTIVE_STATUSES.includes(o.order_status))
  const past = orders.filter((o) => !ACTIVE_STATUSES.includes(o.order_status))

  return (
    <>
      <PageHead
        title="My orders"
        className="max-w-2xl"
        aside={<Button variant="outline" onClick={() => refetch()} disabled={isFetching}>{isFetching ? 'Refreshing…' : 'Refresh'}</Button>}
      />
      <div className="page max-w-2xl">
      <StaleNotice query={query} />

      <div className="space-y-4">
        {active.map((order) => (
          <Link key={order.id} to={`/student/orders/${order.id}`} className="block rounded-2xl active:opacity-90">
            <OrderCard>
              <p className="mb-2 flex items-baseline justify-between gap-4">
                <span className="truncate font-semibold">{order.outlets?.name ?? 'Outlet'}</span>
                <span className="tabular-nums">{formatPrice(order.total_amount)}</span>
              </p>
              <PickupTime {...pickupParts(order.scheduled_pickup_at)} />
              <p className="mt-2 truncate text-ink-soft">{dishNames(order)}</p>
              <OrderSteps status={order.order_status} className="mt-4" />
              <p className="mt-4 border-t border-dashed border-line pt-3 font-semibold text-primary-dark">
                {order.order_status === 'READY' ? 'Show QR code' : 'View order'}
              </p>
            </OrderCard>
          </Link>
        ))}
      </div>

      {past.length > 0 && (
        <section className={active.length > 0 ? 'mt-10' : undefined}>
          <h2 className="mb-2 text-lg">Past orders</h2>
          <ul className="rows">
            {past.map((order) => {
              const { time, period, day } = pickupParts(order.scheduled_pickup_at)
              return (
                <li key={order.id}>
                  <Link to={`/student/orders/${order.id}`} className="flex items-center justify-between gap-4 py-3 hover:underline">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{order.outlets?.name ?? 'Outlet'}, {formatPrice(order.total_amount)}</span>
                      <span className="block truncate">{dishNames(order)}</span>
                      <span className="block text-sm text-ink-soft">{day}, {time} {period}</span>
                    </span>
                    <OrderStatusBadge status={order.order_status} />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      </div>
    </>
  )
}
