import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { ACTIVE_STATUSES, useOrders } from '@/hooks/useOrders'
import { flamesForStatus } from '@/lib/burner'
import { cn, formatPrice, pickupParts } from '@/lib/utils'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { PickupTime, OrderCard } from '@/components/OrderCard'
import { Burner } from '@/components/Burner'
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
      <EmptyState title="No orders yet" hint="Your orders and their QR codes will appear here.">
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
          <Link key={order.id} to={`/student/orders/${order.id}`} className="block rounded-md transition-[filter] active:brightness-95">
            <OrderCard className={cn(order.order_status === 'READY' && 'bg-ember')}>
              <p className="mb-4 flex items-baseline justify-between gap-4 text-lg">
                <span className="truncate font-semibold">{order.outlets?.name ?? 'Outlet'}</span>
                <span className="tabular-nums">{formatPrice(order.total_amount)}</span>
              </p>
              <div className="flex items-center justify-between gap-3">
                <PickupTime {...pickupParts(order.scheduled_pickup_at)} />
                <Burner
                  lit={flamesForStatus(order.order_status)}
                  jets={20}
                  className={cn('w-16 min-[360px]:w-20', order.order_status === 'READY' ? 'text-white' : 'text-primary')}
                />
              </div>
              <p className="mt-4 flex items-center justify-between gap-4 border-t-2 border-ink pt-4 text-lg font-semibold">
                <OrderStatusBadge status={order.order_status} />
                <span className="underline underline-offset-4">{order.order_status === 'READY' ? 'Show QR code' : 'View order'}</span>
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
