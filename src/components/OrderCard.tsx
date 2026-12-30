import type { ReactNode } from 'react'
import { cn, pickupParts } from '@/lib/utils'
import type { Order } from '@/types/database'

type Status = Order['order_status']

const steps: { status: Status; label: string }[] = [
  { status: 'PLACED', label: 'Placed' },
  { status: 'ACCEPTED', label: 'Accepted' },
  { status: 'PREPARING', label: 'Preparing' },
  { status: 'READY', label: 'Ready' },
]

/** How far an order has got. */
export function OrderSteps({ status, className }: { status: Status; className?: string }) {
  const current = steps.findIndex((s) => s.status === status)
  if (current < 0) return null
  return (
    <ol className={cn('flex gap-1.5', className)}>
      {steps.map((step, i) => (
        <li key={step.status} aria-current={i === current ? 'step' : undefined} className={cn('flex-1 text-xs min-[360px]:text-sm', i === current ? 'font-semibold' : 'text-ink-soft')}>
          <span className={cn('mb-1.5 block h-1.5 rounded-full transition-colors', i > current ? 'bg-ink/15' : status === 'READY' ? 'bg-ready' : 'bg-primary-bright')} />
          {step.label}
        </li>
      ))}
    </ol>
  )
}

export function PickupTime({ time, period, day }: ReturnType<typeof pickupParts>) {
  return (
    <p className="flex items-baseline gap-x-2">
      <span className="text-4xl font-extrabold tabular-nums leading-none tracking-tight">{time}</span>
      <span className="font-medium">{period}, {day}</span>
    </p>
  )
}

/** Used wherever an order is shown. */
export function OrderCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('card', className)}>{children}</div>
}
