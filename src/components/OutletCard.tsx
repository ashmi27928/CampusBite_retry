import { Link } from 'react-router-dom'
import { Star, Utensils } from 'lucide-react'
import { useRatings } from '@/hooks/useOutlets'
import { photoUrl } from '@/lib/photos'
import type { Outlet } from '@/types/database'
import { cn, isOpenNow, openingStatus, pickupParts } from '@/lib/utils'

/** An outlet's photo, or a plain tint until it has one. */
export function OutletPhoto({ outlet, className }: { outlet: Outlet; className?: string }) {
  return (
    <div className={cn('flex items-center justify-center overflow-hidden rounded-2xl bg-primary-pale text-primary/60', className)}>
      {outlet.image_url
        ? <img src={photoUrl(outlet.image_url)} alt="" width={720} height={432} loading="lazy" className="h-full w-full object-cover" />
        : <Utensils size={36} strokeWidth={1.5} aria-hidden />}
    </div>
  )
}

/** Average stars, once enough students have rated the outlet. */
export function OutletRating({ outletId }: { outletId: string }) {
  const rating = useRatings().data?.[outletId]
  if (!rating) return null
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink">
      <Star size={16} className="fill-primary-bright text-primary-bright" aria-hidden />
      <span className="tabular-nums">{rating.rating.toFixed(1)}<span className="sr-only"> out of 5 stars</span></span>
      <span className="font-normal text-ink-soft">from {rating.students} students</span>
    </span>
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
          <OutletRating outletId={outlet.id} />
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
