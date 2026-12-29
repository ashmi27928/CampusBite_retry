import { Link, useParams } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useOrder, useOrders, useUpdateOrderStatus } from '@/hooks/useOrders'
import { formatDateTime, formatPrice } from '@/lib/utils'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import type { Order } from '@/types/database'

type Status = Order['order_status']

// Mirrors the transitions allowed by update_order_status in the database
const actions: Partial<Record<Status, { status: Status; label: string }[]>> = {
  PLACED: [{ status: 'ACCEPTED', label: 'Accept' }, { status: 'REJECTED', label: 'Reject' }],
  ACCEPTED: [{ status: 'PREPARING', label: 'Start preparing' }],
  PREPARING: [{ status: 'READY', label: 'Mark ready' }],
  READY: [{ status: 'COLLECTED', label: 'Mark collected' }, { status: 'UNCOLLECTED', label: 'Not collected' }],
}

function VendorOrderCard({ order }: { order: Order }) {
  const update = useUpdateOrderStatus()

  return (
    <article className="card">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="font-bold text-brown-900">{order.order_number}</h2>
          <p className="text-sm text-brown-500">Pickup {formatDateTime(order.scheduled_pickup_at)}</p>
        </div>
        <OrderStatusBadge status={order.order_status} />
      </div>
      <ul className="mb-3 space-y-1 text-sm text-brown-900">
        {order.order_items.map((i) => (
          <li key={i.id}><b>{i.quantity}×</b> {i.item_name_snapshot}</li>
        ))}
      </ul>
      <p className="mb-3 text-sm text-brown-600">
        {formatPrice(order.total_amount)} · {order.payment_status === 'PAID' ? 'Paid' : 'Collect payment at pickup'}
      </p>
      <div className="flex gap-2">
        {actions[order.order_status]?.map((a, i) => (
          <Button
            key={a.status}
            size="sm"
            variant={i === 0 ? 'primary' : 'outline'}
            disabled={update.isPending}
            onClick={() => {
              if (i === 0 || window.confirm(`${a.label}: ${order.order_number}?`)) {
                update.mutate({ id: order.id, status: a.status })
              }
            }}
          >
            {a.label}
          </Button>
        ))}
      </div>
      {update.error && <p role="alert" className="mt-3 text-sm text-red-600">{update.error.message}</p>}
    </article>
  )
}

export function VendorOrders() {
  const { profile } = useAuth()
  const { orders, isLoading, error, refetch } = useOrders()

  if (isLoading) return <div className="max-w-5xl mx-auto px-4 py-8"><Skeleton className="h-64" /></div>
  if (error) return <ErrorState message={error.message} onRetry={() => refetch()} />

  // RLS also returns orders the vendor placed as a customer elsewhere
  const mine = orders.filter((o) => o.outlet_id === profile?.outlet_id)
  const active = mine
    .filter((o) => actions[o.order_status])
    .sort((a, b) => (a.scheduled_pickup_at ?? '').localeCompare(b.scheduled_pickup_at ?? ''))
  const finished = mine.filter((o) => !actions[o.order_status]).slice(0, 20)

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-charcoal-900">Outlet orders</h1>
        <Button asChild size="sm" variant="outline"><Link to="/vendor/menu">Manage menu</Link></Button>
      </div>
      {active.length === 0
        ? <EmptyState title="No active orders" hint="New orders appear here on their own." />
        : <div className="grid gap-4 md:grid-cols-2">{active.map((o) => <VendorOrderCard key={o.id} order={o} />)}</div>}
      {finished.length > 0 && (
        <>
          <h2 className="font-display text-lg font-bold text-charcoal-900 mt-10 mb-4">Recently finished</h2>
          <div className="grid gap-4 md:grid-cols-2">{finished.map((o) => <VendorOrderCard key={o.id} order={o} />)}</div>
        </>
      )}
    </div>
  )
}

/** Opened by scanning the student's pickup QR code. */
export function VendorOrderPage() {
  const { orderId } = useParams()
  const { data: order, isLoading, error, refetch } = useOrder(orderId!)

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <Link to="/vendor" className="block mb-6 text-sm text-brown-500 hover:text-orange-500">← All orders</Link>
      {isLoading && <Skeleton className="h-48" />}
      {error && <ErrorState message="This order was not found at your outlet." onRetry={() => refetch()} />}
      {order && <VendorOrderCard order={order} />}
    </div>
  )
}
