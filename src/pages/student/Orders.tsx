import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useOrders } from '@/hooks/useOrders'
import { formatDateTime, formatPrice } from '@/lib/utils'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { Button } from '@/components/ui/Button'

export function StudentOrders() {
  const { profile } = useAuth()
  const { orders = [], isLoading, error, refetch } = useOrders()

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center pt-16">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center pt-16">
        <h2 className="text-red-600 font-bold text-lg mb-2">{error instanceof Error ? error.message : 'Failed to load orders'}</h2>
        <Button onClick={() => refetch()} className="mt-4">Try again</Button>
      </div>
    )
  }

  const studentOrders = orders.filter((o) => o.student_id === profile?.id)

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-charcoal-900">My Orders</h1>
        <Button onClick={() => refetch()}>Refresh</Button>
      </div>

      {studentOrders.length === 0 ? (
        <div className="text-center py-20">
          <div className="text-brown-600/50 text-6xl mb-4">📦</div>
          <h3 className="font-display font-bold text-lg text-charcoal-900 mb-2">No orders yet</h3>
          <p className="text-brown-500 text-sm">Place your first order from any campus outlet.</p>
          <Button asChild>
            <Link to="/outlets">Explore Outlets</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {studentOrders.map((order) => (
            <div key={order.id} className="card p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-bold text-brown-900">{order.order_number}</h3>
                  <p className="text-sm text-brown-500">
                    {order.outlets?.name ?? 'Outlet'} · Pickup {formatDateTime(order.scheduled_pickup_at)}
                  </p>
                </div>
                <OrderStatusBadge status={order.order_status} />
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-brown-600">Total</span>
                <span className="font-bold text-brown-900">{formatPrice(order.total_amount)}</span>
              </div>
              <div className="flex gap-2">
                <Button
                  asChild
                  size="sm"
                  className="flex-1"
                  variant="outline"
                >
                  <Link to={`/student/orders/${order.id}`}>View details</Link>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
