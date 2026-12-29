import { cn } from '@/lib/utils'
import type { Order } from '@/types/database'

const labels: Record<Order['order_status'], string> = {
  PLACED: 'Placed',
  ACCEPTED: 'Accepted',
  PREPARING: 'Preparing',
  READY: 'Ready',
  COLLECTED: 'Collected',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
  UNCOLLECTED: 'Not collected',
}

const failed: Order['order_status'][] = ['REJECTED', 'CANCELLED', 'EXPIRED', 'UNCOLLECTED']

export function OrderStatusBadge({ status }: { status: Order['order_status'] }) {
  return (
    <span className={cn(
      'shrink-0 rounded px-2 py-0.5 text-sm font-medium',
      status === 'READY' ? 'bg-green-700 text-white' : failed.includes(status) ? 'bg-red-700/10 text-red-700' : 'bg-ink/10 text-ink'
    )}>
      {labels[status]}
    </span>
  )
}
