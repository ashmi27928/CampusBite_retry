import { Link, useParams } from 'react-router-dom'
import { useOrder, useUpdateOrderStatus } from '@/hooks/useOrders'
import { cn, formatDateTime, formatPrice } from '@/lib/utils'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { Button } from '@/components/ui/Button'
import { QRCodeComponent } from '@/components/ui/QRCode'
import type { Order } from '@/types/database'

const endedMessages: Partial<Record<Order['order_status'], string>> = {
  REJECTED: "The outlet couldn't make this order. You don't need to pay.",
  CANCELLED: "You cancelled this order. You don't need to pay.",
  EXPIRED: 'This order was closed because its pickup time passed.',
  UNCOLLECTED: 'The outlet marked this order as not collected.',
}

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()

  const { data: order, isLoading, error, refetch } = useOrder(orderId!)
  const updateStatus = useUpdateOrderStatus()

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center pt-16">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center pt-16">
        <h2 className="text-red-600 font-bold text-lg mb-2">Order not found</h2>
        <Button asChild>
          <Link to="/student/orders">Back to orders</Link>
        </Button>
      </div>
    )
  }

  const statusSteps = [
    { key: 'PLACED', label: 'Placed', icon: '📝' },
    { key: 'ACCEPTED', label: 'Accepted', icon: '✅' },
    { key: 'PREPARING', label: 'Preparing', icon: '🍳' },
    { key: 'READY', label: 'Ready for pickup', icon: '✨' },
    { key: 'COLLECTED', label: 'Collected', icon: '📦' },
  ]

  const currentStepIndex = statusSteps.findIndex((s) => s.key === order.order_status)

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <Button asChild variant="outline" size="sm">
          <Link to="/student/orders">← Back to orders</Link>
        </Button>
        <Button onClick={() => refetch()} size="sm">Refresh</Button>
      </div>

      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="font-display text-xl font-bold text-charcoal-900">
              Order #{order.order_number}
            </h1>
            <p className="text-brown-600 text-sm">
              {new Date(order.created_at).toLocaleDateString('en-IN', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
          <OrderStatusBadge status={order.order_status} />
        </div>

        {/* Progress tracker; cancelled, rejected and uncollected orders have no step */}
        {currentStepIndex >= 0 && (
          <ol className="grid grid-cols-5 gap-1 mb-6">
            {statusSteps.map((step, i) => (
              <li
                key={step.key}
                aria-current={i === currentStepIndex ? 'step' : undefined}
                className={cn('text-center text-xs font-medium', i <= currentStepIndex ? 'text-orange-600' : 'text-brown-400')}
              >
                <div className={cn('mb-2 h-1.5 rounded-full', i <= currentStepIndex ? 'bg-orange-500' : 'bg-brown-600/20')} />
                <span aria-hidden>{step.icon}</span> {step.label}
              </li>
            ))}
          </ol>
        )}

        {endedMessages[order.order_status] && (
          <p className="mb-6 rounded-lg bg-brown-50 p-3 text-sm text-brown-700">{endedMessages[order.order_status]}</p>
        )}

        {/* Order items */}
        <div className="mb-6">
          <h2 className="font-display font-bold text-lg text-charcoal-900 mb-3">Order items</h2>
          <div className="space-y-3">
            {order.order_items.map((item) => (
              <div key={item.id} className="flex items-center justify-between p-3 border border-brown-600/10 rounded-lg bg-brown-50/30">
                <div>
                  <p className="font-medium text-brown-900">{item.item_name_snapshot}</p>
                  <p className="text-sm text-brown-500">
                    ×{item.quantity} · {formatPrice(item.unit_price_snapshot)} each
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-brown-900">{formatPrice(item.total_price)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Totals */}
        <div className="border-t border-brown-600/20 pt-6 space-y-2 mb-6">
          <div className="flex justify-between text-sm">
            <span className="text-brown-600">Subtotal</span>
            <span className="text-brown-900">{formatPrice(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm font-bold">
            <span className="text-brown-600">Total</span>
            <span className="text-orange-500">{formatPrice(order.total_amount)}</span>
          </div>
        </div>

        {/* Pickup details */}
        <div className="mb-6">
          <h2 className="font-display font-bold text-lg text-charcoal-900 mb-3">Pickup details</h2>
          <div className="space-y-2">
            <p className="text-sm text-brown-600">
              <span className="font-medium">Outlet:</span> {order.outlets?.name ?? 'Unavailable'}
            </p>
            <p className="text-sm text-brown-600">
              <span className="font-medium">Pickup time:</span> {formatDateTime(order.scheduled_pickup_at)}
            </p>
            <p className="text-sm text-brown-600">
              <span className="font-medium">Payment:</span>{' '}
              {order.payment_method === 'ONLINE' ? 'Online (Razorpay)' : 'Pay at pickup'}
            </p>
            <p className="text-sm text-brown-600">
              <span className="font-medium">Payment status:</span>{' '}
              {order.payment_status === 'PAID' ? 'Paid' : order.payment_status === 'PENDING' ? 'Pending' : order.payment_status}
            </p>
          </div>
        </div>

        {/* QR Code section */}
        {order.order_status === 'READY' && (
          <div className="bg-brown-50 rounded-xl p-6 border border-brown-600/20">
            <h2 className="font-display font-bold text-lg text-charcoal-900 mb-4">Pickup QR Code</h2>
            <p className="text-brown-600 text-sm mb-4">
              Show this QR code to the vendor at the counter to collect your order.
            </p>
            <div className="flex justify-center mb-4">
              {/* A link, so any phone camera opens the vendor's collect page */}
              <QRCodeComponent value={`${window.location.origin}/vendor/orders/${order.id}`} size={180} />
            </div>
            <p className="text-xs text-brown-500 text-center">
              Order number: {order.order_number}
            </p>
          </div>
        )}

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
        {updateStatus.error && <p role="alert" className="mt-3 text-sm text-red-600">{updateStatus.error.message}</p>}
      </div>
    </div>
  )
}
