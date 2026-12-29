import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { ACTIVE_STATUSES, useOrders } from '@/hooks/useOrders'
import { formatPrice, pickupParts } from '@/lib/utils'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { OrderSteps, PickupTime, OrderCard } from '@/components/OrderCard'
import { FoodTile, foodFor } from '@/components/Food'
import { PageHead } from '@/components/PageHead'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'

export function StudentOrders() {
  const { profile } = useAuth()
  const { data: orders = [], isLoading, isLoadingError, isFetching, error, refetch } = useOrders(profile?.id)

  if (isLoading) return <PageSkeleton />
  if (isLoadingError) return <ErrorState message={error.message} onRetry={() => refetch()} />

  if (orders.length === 0) {
    return (
      <EmptyState food="noodles" title="No orders yet" hint="Your orders and their QR codes will appear here.">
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

      <div className="space-y-4">
        {active.map((order) => (
          <Link key={order.id} to={`/student/orders/${order.id}`} className="block rounded-2xl transition-[filter] active:brightness-95">
            <OrderCard>
              <p className="mb-3 flex items-baseline justify-between gap-4">
                <span className="truncate text-lg font-semibold">{order.outlets?.name ?? 'Outlet'}</span>
                <span className="tabular-nums text-ink-soft">{formatPrice(order.total_amount)}</span>
              </p>
              <div className="flex items-center justify-between gap-4">
                <PickupTime {...pickupParts(order.scheduled_pickup_at)} />
                <FoodTile kind={foodFor(`${order.order_items.map((i) => i.item_name_snapshot).join(' ')} ${order.outlets?.name}`)} className="h-16 w-16 min-[360px]:h-20 min-[360px]:w-20" />
              </div>
              <div className="mt-6"><OrderSteps status={order.order_status} /></div>
              <p className={order.order_status === 'READY' ? 'btn-primary mt-5 w-full' : 'mt-5 font-semibold underline underline-offset-4'}>
                {order.order_status === 'READY' ? 'Show QR code' : 'View order'}
              </p>
            </OrderCard>
          </Link>
        ))}
      </div>

      {past.length > 0 && (
        <section className={active.length > 0 ? 'mt-10' : undefined}>
          <h2 className="mb-3 text-3xl">Past orders</h2>
          <ul className="rows">
            {past.map((order) => {
              const { time, period, day } = pickupParts(order.scheduled_pickup_at)
              return (
                <li key={order.id}>
                  <Link to={`/student/orders/${order.id}`} className="flex items-center justify-between gap-4 py-3 hover:underline">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{order.outlets?.name ?? 'Outlet'}, {formatPrice(order.total_amount)}</span>
                      <span className="block text-ink-soft">{day}, {time} {period}</span>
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
