import { Link, useParams } from 'react-router-dom'
import { ACTIVE_STATUSES, useOrder, useUpdateOrderStatus } from '@/hooks/useOrders'
import { errorText, formatPrice, pickupParts } from '@/lib/utils'
import { OrderSteps, PickupTime, OrderCard } from '@/components/OrderCard'
import { Plate, platePortions } from '@/components/Plate'
import { BackLink } from '@/components/ui/BackLink'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { QRCodeComponent } from '@/components/ui/QRCode'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { StaleNotice } from '@/components/ui/StaleNotice'
import type { Order } from '@/types/database'

const messages: Record<Order['order_status'], { title: string; text: string }> = {
  PLACED: { title: 'Waiting for the outlet', text: 'You can cancel until they accept it.' },
  ACCEPTED: { title: 'Order accepted', text: 'The kitchen will start preparing it.' },
  PREPARING: { title: 'Being prepared', text: 'Your QR code appears here when the food is ready.' },
  READY: { title: 'Ready to collect', text: 'Show this code at the counter.' },
  COLLECTED: { title: 'Collected', text: 'This order is complete.' },
  REJECTED: { title: 'The outlet can’t make this order', text: 'You don’t need to pay. Try another time or outlet.' },
  CANCELLED: { title: 'Order cancelled', text: 'You don’t need to pay.' },
  EXPIRED: { title: 'Order expired', text: 'It was closed because its pickup time passed.' },
  UNCOLLECTED: { title: 'Not collected', text: 'The outlet marked this order as not collected.' },
}

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()

  const query = useOrder(orderId!)
  const { data: order, isLoading, isFetching, refetch } = query
  const updateStatus = useUpdateOrderStatus()

  if (isLoading) return <PageSkeleton />

  if (!order) {
    return (
      <EmptyState title="Order not found" hint="Check your connection, or open it again from your orders.">
        <Button asChild><Link to="/student/orders">My orders</Link></Button>
      </EmptyState>
    )
  }

  const { title, text } = messages[order.order_status]

  return (
    <div className="page max-w-md">
      <div className="flex items-center justify-between">
        <BackLink to="/student/orders">My orders</BackLink>
        <Button variant="ghost" className="-mr-3 -mt-3 px-3" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? 'Refreshing…' : 'Refresh'}
        </Button>
      </div>

      <StaleNotice query={query} />
      <div role="status" className="mb-5">
        <h1 className="text-4xl">{title}</h1>
        <p className="mt-1 text-lg text-ink-soft">{text}</p>
      </div>

      <OrderCard>
        {order.order_status === 'READY' && (
          <>
            <div className="flex justify-center">
              {/* A link, so any phone camera opens the vendor's collect page */}
              <QRCodeComponent value={`${window.location.origin}/vendor/orders/${order.id}`} size={260} />
            </div>
            <p className="text-center text-xl font-semibold tabular-nums">{order.order_number}</p>
            <div className="rule" />
          </>
        )}

        {['PLACED', 'ACCEPTED', 'PREPARING'].includes(order.order_status) && (
          <Plate filled={platePortions(order.order_status)} className="mx-auto mb-6 w-52" />
        )}

        <p className="mb-3 text-lg font-medium">{order.outlets?.name ?? 'Outlet'}</p>
        <PickupTime {...pickupParts(order.scheduled_pickup_at)} />
        <div className="mt-6 empty:hidden"><OrderSteps status={order.order_status} /></div>

        <div className="rule" />
        <ul className="space-y-1">
          {order.order_items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4">
              <span className="min-w-0 break-words">{item.quantity} {item.item_name_snapshot}</span>
              <span className="tabular-nums">{formatPrice(item.total_price)}</span>
            </li>
          ))}
        </ul>
        <div className="rule" />

        <p className="flex justify-between text-xl font-semibold">
          <span>Total</span><span className="tabular-nums">{formatPrice(order.total_amount)}</span>
        </p>
        <p className="mt-1 flex justify-between gap-4 text-ink-soft">
          <span>
            {order.payment_status === 'PAID' ? 'Paid' : ACTIVE_STATUSES.includes(order.order_status) ? 'Pay at the counter' : 'Not paid'}
          </span>
          {order.order_status !== 'READY' && <span className="tabular-nums">{order.order_number}</span>}
        </p>
      </OrderCard>

      {order.order_status === 'PLACED' && (
        <Button
          variant="outline"
          className="mt-6 w-full"
          disabled={updateStatus.isPending}
          onClick={() => {
            if (window.confirm('Cancel this order?')) updateStatus.mutate({ id: order.id, status: 'CANCELLED' })
          }}
        >
          Cancel order
        </Button>
      )}
      {updateStatus.error && <p role="alert" className="mt-3 text-red-700">{errorText(updateStatus.error)}</p>}
    </div>
  )
}
