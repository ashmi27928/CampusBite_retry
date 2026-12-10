import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useOrders } from '@/hooks/useOrders'
import { formatPrice, formatTime } from '@/lib/utils'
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
                    {new Date(order.created_at).toLocaleDateString('en-IN', {
                      weekday: 'short',
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })} · {formatTime(order.scheduled_pickup_at)}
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
