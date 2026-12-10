import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { formatPrice, formatTime } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { QRCodeComponent } from '@/components/ui/QRCode'

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()

  if (!orderId) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center pt-16">
        <h2 className="text-red-600 font-bold text-lg mb-2">Invalid order</h2>
      </div>
    )
  }

  const { data: order, isLoading, error, refetch } = useQuery({
    queryKey: ['order', orderId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('*, order_items(*)')
        .eq('id', orderId)
        .single()
      if (error) throw error
      return data
    },
    enabled: !!orderId,
  })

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
          <a href="/student/orders">Back to orders</a>
        </Button>
      </div>
    )
  }

  const showQR = order.order_status === 'READY' || order.order_status === 'COLLECTED'
  const canCollect = order.order_status === 'READY'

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
          <a href="/student/orders">← Back to orders</a>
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
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium border ${
              order.order_status === 'READY'
                ? 'bg-green-500/10 text-green-600 border-green-500/20'
                : order.order_status === 'COLLECTED'
                  ? 'bg-brown-600/10 text-brown-600 border-brown-600/20'
                  : order.order_status === 'PREPARING'
                    ? 'bg-orange-500/10 text-orange-600 border-orange-500/20'
                    : order.order_status === 'ACCEPTED'
                      ? 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                      : order.order_status === 'PLACED'
                        ? 'bg-brown-600/10 text-brown-600 border-brown-600/20'
                        : 'bg-red-500/10 text-red-600 border-red-500/20'
            }`}
          >
            {order.order_status.replace('_', ' ')}
          </span>
        </div>

        {/* Progress tracker */}
        <div className="flex items-center gap-1 mb-6">
          {statusSteps.map((step, i) => (
            <div key={step.key} className="flex flex-col items-center gap-1 relative z-0">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mb-1 z-10 ${
                i <= currentStepIndex
                  ? 'bg-orange-500 text-white border border-orange-500'
                  : 'bg-brown-50 text-brown-400 border border-brown-600/20'
              }`}>
                {step.icon}
              </div>
              <span className={cn(
                'text-xs font-medium',
                i <= currentStepIndex ? 'text-orange-600' : 'text-brown-400'
              )}>{step.label}</span>
              {i < statusSteps.length - 1 && (
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-full h-0.5 z-0 ${
                  i < currentStepIndex ? 'bg-orange-500' : 'bg-brown-600/20'
                }" />
              )}
            </div>
          ))}
        </div>

        {/* Order items */}
        <div className="mb-6">
          <h2 className="font-display font-bold text-lg text-charcoal-900 mb-3">Order items</h2>
          <div className="space-y-3">
            {(order.order_items || []).map((item: any) => (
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
              <span className="font-medium">Outlet:</span> {order.outlet_id}
            </p>
            <p className="text-sm text-brown-600">
              <span className="font-medium">Pickup time:</span> {formatTime(order.scheduled_pickup_at)}
            </p>
            <p className="text-sm text-brown-600">
              <span className="font-medium">Payment:</span>
              {order.payment_method === 'ONLINE' ? 'Online (Razorpay)' : 'Pay at pickup'}
            </p>
            <p className="text-sm text-brown-600">
              <span className="font-medium">Payment status:</span>
              {order.payment_status === 'PAID' ? 'Paid' : order.payment_status === 'PENDING' ? 'Pending' : order.payment_status}
            </p>
          </div>
        </div>

        {/* QR Code section */}
        {showQR && (
          <div className="bg-brown-50 rounded-xl p-6 border border-brown-600/20">
            <h2 className="font-display font-bold text-lg text-charcoal-900 mb-4">Pickup QR Code</h2>
            <p className="text-brown-600 text-sm mb-4">
              Show this QR code to the vendor at the counter to collect your order.
            </p>
            <div className="flex justify-center mb-4">
              <QRCodeComponent value={order.id} size={180} />
            </div>
            <p className="text-xs text-brown-500 text-center">
              Order ID: {order.id}
            </p>
            {canCollect && (
              <Button className="w-full mt-4" onClick={() => {}}>
                Mark as Collected
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function cn(...classes: (string | undefined | null | boolean)[]) {
  return classes.filter(Boolean).join(' ')
}
