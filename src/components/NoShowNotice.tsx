import { Link } from 'react-router-dom'
import { NO_SHOW_DAYS, useNoShows } from '@/hooks/useOrders'
import { CAMPUS_TIME_ZONE, cn } from '@/lib/utils'

/** How many orders the student didn't collect, and what happens at three. The database enforces it. */
export function NoShowNotice({ className }: { className?: string }) {
  const { data: missed = [] } = useNoShows()
  if (missed.length === 0) return null
  // The day after the third-newest one is too old to count
  const again = missed[2] && new Date(Date.parse(missed[2]) + (NO_SHOW_DAYS + 1) * 86_400_000)
    .toLocaleDateString('en-GB', { timeZone: CAMPUS_TIME_ZONE, day: 'numeric', month: 'long' })
  return (
    <div className={cn('rounded-2xl bg-primary-pale p-4', className)}>
      <p className="font-semibold text-primary-dark">{again ? `You can order again on ${again}` : `${missed.length} of 3 uncollected orders`}</p>
      <p className="mt-1">
        {again
          ? `You didn’t collect 3 orders in ${NO_SHOW_DAYS} days. The outlet cooked that food for you.`
          : `After 3 in ${NO_SHOW_DAYS} days, you can’t order for a while. If you can’t come, cancel before the outlet accepts.`}
        {' '}Is this a mistake? <Link to="/help" className="underline underline-offset-4">Tell us</Link>
      </p>
    </div>
  )
}
