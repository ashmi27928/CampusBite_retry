import { cn } from '@/lib/utils'
import type { Order } from '@/types/database'

const styles: Partial<Record<Order['order_status'], string>> = {
  PLACED: 'bg-brown-600/10 text-brown-600 border-brown-600/20',
  ACCEPTED: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  PREPARING: 'bg-orange-500/10 text-orange-600 border-orange-500/20',
  READY: 'bg-green-500/10 text-green-600 border-green-500/20',
  COLLECTED: 'bg-brown-600/10 text-brown-600 border-brown-600/20',
}

export function OrderStatusBadge({ status }: { status: Order['order_status'] }) {
  return (
    <span className={cn(
      'inline-flex items-center rounded-full px-3 py-1 text-xs font-medium border',
      styles[status] ?? 'bg-red-500/10 text-red-600 border-red-500/20'
    )}>
      {status}
    </span>
  )
}
