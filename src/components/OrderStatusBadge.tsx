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
      'shrink-0 rounded-full px-3 py-1 text-sm font-semibold leading-tight',
      status === 'READY' ? 'bg-ready text-white' : status === 'PLACED' ? 'bg-primary-pale text-primary-dark' : failed.includes(status) ? 'bg-red-50 text-red-700' : 'bg-wash text-ink'
    )}>
      {labels[status]}
    </span>
  )
}
