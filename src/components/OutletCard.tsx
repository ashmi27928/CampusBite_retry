import { Link } from 'react-router-dom'
import { Utensils } from 'lucide-react'
import type { Outlet } from '@/types/database'
import { cn, isOpenNow, openingStatus, pickupParts } from '@/lib/utils'

/** An outlet's photo, or a plain tint until it has one. */
export function OutletPhoto({ outlet, className }: { outlet: Outlet; className?: string }) {
  return (
    <div className={cn('flex items-center justify-center overflow-hidden rounded-2xl bg-primary-pale text-primary/60', className)}>
      {outlet.image_url
        ? <img src={outlet.image_url} alt="" width={720} height={432} loading="lazy" className="h-full w-full object-cover" />
        : <Utensils size={36} strokeWidth={1.5} aria-hidden />}
    </div>
  )
}

export function OutletCard({ outlet, firstSlot }: { outlet: Outlet; firstSlot?: string }) {
  const first = firstSlot && pickupParts(firstSlot)
  return (
    <article>
      <Link to={`/outlets/${outlet.id}`} className="group block rounded-2xl active:opacity-90">
        <div className="relative">
          <OutletPhoto outlet={outlet} className="aspect-[5/3] shadow-card" />
          {(first || outlet.is_paused) && (
            <p className={cn('absolute bottom-3 left-3 rounded-lg px-2.5 py-1 text-sm font-semibold shadow-card', first ? 'bg-white' : 'bg-ink text-white')}>
              {first
                ? <>First pickup {first.day === 'Tomorrow' && 'tomorrow, '}<span className="tabular-nums">{first.time} {first.period}</span></>
                : openingStatus(outlet)}
            </p>
          )}
        </div>
        <div className="px-1 pt-3">
          <h3 className="break-words text-lg font-bold leading-snug group-hover:text-primary-dark">{outlet.name}</h3>
          {outlet.description && <p className="text-ink-soft">{outlet.description}</p>}
          <p className="text-sm text-ink-soft">
            {outlet.location && <span className="block">{outlet.location}</span>}
            {!outlet.is_paused && <span className={cn('block', isOpenNow(outlet) && 'font-medium text-ready')}>{openingStatus(outlet)}</span>}
          </p>
        </div>
      </Link>
    </article>
  )
}
