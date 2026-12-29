import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCart } from '@/contexts/CartContext'
import { ACTIVE_STATUSES, useOrder, useUpdateOrderStatus } from '@/hooks/useOrders'
import { getMenuItems } from '@/services/outlets'
import { errorText, formatPrice, pickupParts } from '@/lib/utils'
import { OrderSteps, PickupTime, OrderCard } from '@/components/OrderCard'
import { FoodTile, foodFor } from '@/components/Food'
import { PageHead } from '@/components/PageHead'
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
      <Button className="mt-6 w-full" disabled={orderAgain.isPending} onClick={() => orderAgain.mutate()}>Order again</Button>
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

  return (
    <>
      <PageHead
        title={title}
        live
        back={{ to: '/student/orders', label: 'My orders' }}
        tone={order.order_status === 'READY' ? 'leaf' : ACTIVE_STATUSES.includes(order.order_status) ? 'mango' : 'plain'}
        className="max-w-md"
      >
        {text}
      </PageHead>
      <div className="page max-w-md md:pt-6">
      <StaleNotice query={query} />

      <OrderCard>
        {order.order_status === 'READY' && (
          <>
            <div className="flex justify-center">
              {/* A link, so any phone camera opens the vendor's collect page */}
              <QRCodeComponent value={`${window.location.origin}/vendor/orders/${order.id}`} size={260} />
            </div>
            <p className="text-center font-display text-3xl font-bold leading-none">{order.order_number}</p>
            <div className="rule" />
          </>
        )}

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-lg font-semibold">{order.outlets?.name ?? 'Outlet'}</p>
            <PickupTime {...pickupParts(order.scheduled_pickup_at)} />
          </div>
          <FoodTile kind={foodFor(`${order.order_items.map((i) => i.item_name_snapshot).join(' ')} ${order.outlets?.name}`)} className="h-20 w-20 max-[359px]:hidden" />
        </div>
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

      {!ACTIVE_STATUSES.includes(order.order_status) && order.outlets && <OrderAgain order={order} outletName={order.outlets.name} />}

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
      <Button variant="ghost" className="mt-4 w-full" onClick={() => refetch()} disabled={isFetching}>
        {isFetching ? 'Refreshing…' : 'Refresh'}
      </Button>
      </div>
    </>
  )
}
