import type { ReactNode } from 'react'
import { cn, pickupParts } from '@/lib/utils'
import type { Order } from '@/types/database'

type Status = Order['order_status']

const steps: { status: Status; label: string }[] = [
  { status: 'PLACED', label: 'Placed' },
  { status: 'ACCEPTED', label: 'Accepted' },
  { status: 'PREPARING', label: 'Preparing' },
  { status: 'READY', label: 'Ready' },
  { status: 'COLLECTED', label: 'Collected' },
]

/** A paper canteen slip. Used wherever an order is shown. */
export function Slip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('slip', className)}>
      <div className="slip-paper">{children}</div>
    </div>
  )
}

export function PickupTime({ time, period, day }: ReturnType<typeof pickupParts>) {
  return (
    <p className="flex items-baseline gap-2">
      <span className="pickup-time text-6xl">{time}</span>
      <span className="text-lg text-ink-soft">{period}, {/^To/.test(day) ? day.toLowerCase() : day}</span>
    </p>
  )
}

/** Renders nothing for cancelled, rejected, expired and uncollected orders, which have no step. */
export function OrderSteps({ status }: { status: Status }) {
  const current = steps.findIndex((s) => s.status === status)
  if (current < 0) return null
  return (
    <ol className="grid grid-cols-5 gap-1">
      {steps.map((s, i) => (
        <li
          key={s.status}
          aria-current={i === current ? 'step' : undefined}
          className={cn('text-xs sm:text-sm', i === current ? 'font-semibold text-ink' : 'text-ink-muted')}
        >
          <div className={cn('mb-2 h-1.5 rounded-full', i < current ? 'bg-ink' : i === current ? 'bg-orange-500' : 'bg-ink/15')} />
          {s.label}
        </li>
      ))}
    </ol>
  )
}
