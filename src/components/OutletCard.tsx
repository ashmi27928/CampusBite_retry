import { Link } from 'react-router-dom'
import { Burner } from '@/components/Burner'
import type { Outlet } from '@/types/database'
import { cn, openingStatus, pickupParts } from '@/lib/utils'

/** One outlet as a full-width row. Its burner is lit when it has a pickup time to offer. */
export function OutletCard({ outlet, firstSlot }: { outlet: Outlet; firstSlot?: string }) {
  const first = firstSlot && pickupParts(firstSlot)
  return (
    <article>
      <Link to={`/outlets/${outlet.id}`} className="group grid grid-cols-[2.75rem_1fr] items-start gap-x-4 gap-y-3 py-5 transition-colors hover:bg-steel active:bg-steel md:grid-cols-[4.5rem_1fr_auto] md:items-center md:gap-x-6 md:px-4 md:py-7">
        <Burner lit={first ? 60 : 0} jets={20} className="w-full text-primary" />
        <div className="min-w-0">
          <h3 className={cn('break-words font-display text-3xl font-extrabold leading-none tracking-tight [font-stretch:112%] group-hover:underline group-hover:decoration-4 group-hover:underline-offset-4 md:text-5xl', !first && 'text-ink-soft')}>{outlet.name}</h3>
          <p className="mt-2 text-ink-soft">
            {outlet.description && <span className="block text-ink">{outlet.description}</span>}
            {outlet.location && <span className="block">{outlet.location}</span>}
            <span className="block">{openingStatus(outlet)}</span>
          </p>
        </div>
        {first && (
          <p className="col-start-2 md:col-start-auto md:text-right">
            <span className="block text-ink-soft">First pickup{first.day === 'Tomorrow' && ' tomorrow'}</span>{' '}
            <span className="clock text-4xl md:text-6xl">{first.time}</span>{' '}
            <span className="font-semibold">{first.period}</span>
          </p>
        )}
      </Link>
    </article>
  )
}
