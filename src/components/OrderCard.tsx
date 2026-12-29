import type { ReactNode } from 'react'
import { cn, pickupParts } from '@/lib/utils'
import type { Order } from '@/types/database'

type Status = Order['order_status']

export const steps: { status: Status; label: string }[] = [
  { status: 'PLACED', label: 'Placed' },
  { status: 'ACCEPTED', label: 'Accepted' },
  { status: 'PREPARING', label: 'Preparing' },
  { status: 'READY', label: 'Ready' },
  { status: 'COLLECTED', label: 'Collected' },
]

/** Used wherever an order is shown. */
export function OrderCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-md border-2 border-ink bg-white p-5', className)}>{children}</div>
}

export function PickupTime({ time, period, day }: ReturnType<typeof pickupParts>) {
  return (
    <p className="flex flex-wrap items-end gap-x-2">
      <span className="clock text-5xl">{time}</span>
      <span className="font-semibold leading-tight">{period}<br />{day}</span>
    </p>
  )
}
