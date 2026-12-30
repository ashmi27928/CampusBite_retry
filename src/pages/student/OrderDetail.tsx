import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCart } from '@/contexts/CartContext'
import { ACTIVE_STATUSES, useOrder, useUpdateOrderStatus } from '@/hooks/useOrders'
import { getMenuItems } from '@/services/outlets'
import { cn, errorText, formatPrice, pickupParts } from '@/lib/utils'
import { NotifyButton } from '@/components/NotifyButton'
import { OnTimeQuestion } from '@/components/OnTimeQuestion'
import { OrderSteps, PickupTime } from '@/components/OrderCard'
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
  READY: { title: 'Ready to collect', text: 'Show this code at the counter, then pay.' },
  COLLECTED: { title: 'Collected', text: 'This order is complete.' },
  REJECTED: { title: 'The outlet can’t make this order', text: 'You don’t need to pay. Try another time or outlet.' },
  CANCELLED: { title: 'Order cancelled', text: 'You don’t need to pay.' },
  EXPIRED: { title: 'Order expired', text: 'It was closed because its pickup time passed.' },
  UNCOLLECTED: { title: 'Not collected', text: 'The outlet marked this order as not collected.' },
}

/** Fills the cart with a past order, at today's prices. */
function OrderAgain({ order, outletName }: { order: Order; outletName: string }) {
  const { addItem, clearCart, isEmpty } = useCart()
  const navigate = useNavigate()
  const orderAgain = useMutation({
    mutationFn: () => getMenuItems(order.outlet_id),
    onSuccess: (menu) => {
      const lines = order.order_items.map((line) => ({
        line,
        item: menu.find((m) => m.id === line.menu_item_id && m.is_available),
      }))
      if (!lines.some(({ item }) => item)) return
      if (!isEmpty && !window.confirm('Replace what’s in your cart with this order?')) return
      clearCart()
      for (const { line, item } of lines) {
        if (!item) continue
        addItem({
          menu_item_id: item.id,
          item_name_snapshot: item.name,
          unit_price_snapshot: item.price,
          quantity: line.quantity,
          preparation_minutes_snapshot: item.preparation_minutes,
          outlet_id: order.outlet_id,
          outlet_name: outletName,
        })
      }
      navigate('/cart', { state: { missing: lines.filter(({ item }) => !item).map(({ line }) => line.item_name_snapshot) } })
    },
  })
  const nothingLeft = orderAgain.data && !orderAgain.data.some((m) => m.is_available && order.order_items.some((i) => i.menu_item_id === m.id))

  return (
    <>
      <Button className="w-full" disabled={orderAgain.isPending} onClick={() => orderAgain.mutate()}>Order again</Button>
      {(nothingLeft || orderAgain.error) && (
        <p role="alert" className="mt-3 text-red-700">
          {orderAgain.error ? errorText(orderAgain.error) : 'Nothing from this order is available right now.'}
        </p>
      )}
    </>
  )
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
  const ready = order.order_status === 'READY'
  const active = ACTIVE_STATUSES.includes(order.order_status)

  return (
    <>
      <section className={cn('transition-colors', ready ? 'on-dark bg-ready text-white' : active ? 'bg-primary-pale' : 'bg-wash')}>
        <div className="mx-auto max-w-md px-4 pb-24 pt-5">
          <BackLink to="/student/orders">My orders</BackLink>
          <div role="status">
            <h1 className="text-2xl">{title}</h1>
            <p className="mt-1">{text}</p>
          </div>
        </div>
      </section>
      <div className="mx-auto -mt-20 max-w-md space-y-4 px-4 pb-8">
      <StaleNotice query={query} />

      <div className="card">
        {ready && (
          <>
            {/* A link, so any phone camera opens the vendor's collect page */}
            <div className="mx-auto max-w-[17rem]"><QRCodeComponent value={`${window.location.origin}/vendor/orders/${order.id}`} /></div>
            <p className="mb-4 text-center text-xl font-bold tabular-nums tracking-wide">{order.order_number}</p>
          </>
        )}
        <p className="mb-1 text-sm text-ink-soft">Pickup time</p>
        <PickupTime {...pickupParts(order.scheduled_pickup_at)} />
        <OrderSteps status={order.order_status} className="mt-4" />
      </div>

      <div className="card">
        <h2 className="mb-3 text-lg">{order.outlets?.name ?? 'Outlet'}</h2>
        <ul className="space-y-1">
          {order.order_items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4">
              <span className="min-w-0 break-words">{item.quantity} {item.item_name_snapshot}</span>
              <span className="tabular-nums">{formatPrice(item.total_price)}</span>
            </li>
          ))}
        </ul>
        <div className="rule" />

        <p className="flex justify-between font-bold">
          <span>Total</span><span className="tabular-nums">{formatPrice(order.total_amount)}</span>
        </p>
        <p className="mt-1 flex justify-between gap-4 text-sm text-ink-soft">
          <span>
            {order.payment_status === 'PAID' ? 'Paid' : active ? 'Pay at the counter' : 'Not paid'}
          </span>
          {order.order_status !== 'READY' && <span className="tabular-nums">{order.order_number}</span>}
        </p>
      </div>

      {active && !ready && <NotifyButton label="Tell me when it’s ready" />}

      {order.order_status === 'COLLECTED' && <OnTimeQuestion orderId={order.id} />}

      {!active && order.outlets && <OrderAgain order={order} outletName={order.outlets.name} />}

      {order.order_status === 'PLACED' && (
        <Button
          variant="outline"
          className="w-full"
          disabled={updateStatus.isPending}
          onClick={() => {
            if (window.confirm('Cancel this order?')) updateStatus.mutate({ id: order.id, status: 'CANCELLED' })
          }}
        >
          Cancel order
        </Button>
      )}
      {updateStatus.error && <p role="alert" className="mt-3 text-red-700">{errorText(updateStatus.error)}</p>}
      <Button variant="ghost" className="w-full" onClick={() => refetch()} disabled={isFetching}>
        {isFetching ? 'Refreshing…' : 'Refresh'}
      </Button>
      </div>
    </>
  )
}
