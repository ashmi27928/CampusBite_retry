import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { Outlet } from '@/types/database'
import { cn, isOpenNow, openingStatus, pickupParts } from '@/lib/utils'

export function OutletCard({ outlet, firstSlot }: { outlet: Outlet; firstSlot?: string }) {
  const first = firstSlot && pickupParts(firstSlot)
  return (
    <article>
      <Link to={`/outlets/${outlet.id}`} className="card flex h-full items-center gap-4 transition-colors hover:border-ink/40 active:brightness-95">
        {outlet.image_url && (
          <img src={outlet.image_url} alt="" width={72} height={72} loading="lazy" className="h-[72px] w-[72px] shrink-0 rounded-lg object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-xl font-semibold">{outlet.name}</h3>
          {outlet.location && <p className="truncate text-ink-soft">{outlet.location}</p>}
          <p className={cn('mt-2 text-sm font-semibold', isOpenNow(outlet) ? 'text-primary' : 'text-ink-soft')}>
            {openingStatus(outlet)}
          </p>
          {first && (
            <p className="text-sm text-ink-soft">
              First pickup {first.day === 'Tomorrow' && 'tomorrow, '}{first.time} {first.period}
            </p>
          )}
        </div>
        <ChevronRight size={20} className="shrink-0" aria-hidden />
      </Link>
    </article>
  )
}
