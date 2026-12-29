import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { Outlet } from '@/types/database'
import { cn, isOpenNow, openingStatus } from '@/lib/utils'

export function OutletCard({ outlet }: { outlet: Outlet }) {
  return (
    <article>
      <Link to={`/outlets/${outlet.id}`} className="card group flex h-full items-center gap-4 transition-colors hover:border-primary hover:bg-primary hover:text-white active:brightness-90">
        {outlet.image_url && (
          <img src={outlet.image_url} alt="" width={72} height={72} loading="lazy" className="h-[72px] w-[72px] shrink-0 rounded-lg object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-xl font-bold">{outlet.name}</h3>
          {outlet.location && <p className="truncate text-ink-soft group-hover:text-white">{outlet.location}</p>}
          <p className={cn('mt-2 text-sm font-bold group-hover:text-white', isOpenNow(outlet) ? 'text-green-700' : 'text-ink-soft')}>
            {openingStatus(outlet)}
          </p>
        </div>
        <ChevronRight size={20} className="shrink-0" aria-hidden />
      </Link>
    </article>
  )
}
