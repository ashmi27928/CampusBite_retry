import { Link } from 'react-router-dom'
import { Food, foodsFor, tints } from '@/components/Food'
import type { Outlet } from '@/types/database'
import { cn, isOpenNow, openingStatus, pickupParts } from '@/lib/utils'

export function OutletCard({ outlet, firstSlot }: { outlet: Outlet; firstSlot?: string }) {
  const first = firstSlot && pickupParts(firstSlot)
  const found = foodsFor(`${outlet.description ?? ''} ${outlet.name}`).slice(0, 4)
  const foods = found.length > 0 ? found : ['biryani' as const]
  return (
    <article>
      <Link to={`/outlets/${outlet.id}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-colors hover:border-primary active:brightness-95">
        {outlet.image_url ? (
          <img src={outlet.image_url} alt="" width={480} height={128} loading="lazy" className="h-32 w-full object-cover" />
        ) : (
          <div className={cn('flex h-32 items-center justify-evenly px-3', tints[foods[0]])}>
            {foods.map((kind) => <Food key={kind} kind={kind} className="h-20 w-20 min-w-0 max-[359px]:h-14 max-[359px]:w-14" />)}
          </div>
        )}
        <div className="flex flex-1 flex-col p-4">
          <h3 className="font-display text-3xl font-bold leading-none group-hover:underline">{outlet.name}</h3>
          {outlet.description && <p className="mt-1">{outlet.description}</p>}
          {outlet.location && <p className="text-ink-soft">{outlet.location}</p>}
          <p className={cn('mt-auto pt-3 font-semibold', isOpenNow(outlet) ? 'text-leaf' : 'text-ink-soft')}>{openingStatus(outlet)}</p>
          {first && (
            <p className="font-semibold">
              First pickup {first.day === 'Tomorrow' && 'tomorrow, '}{first.time} {first.period}
            </p>
          )}
        </div>
      </Link>
    </article>
  )
}
