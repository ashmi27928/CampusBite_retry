import { Link } from 'react-router-dom'
import { Outlet } from '@/types/database'
import { cn, formatTime, isOpenNow } from '@/lib/utils'

interface OutletCardProps {
  outlet: Outlet
}

export function OutletCard({ outlet }: OutletCardProps) {
  const open = isOpenNow(outlet)

  return (
    <article className={cn('card', 'group')} >
      {outlet.image_url ? (
        <img
          src={outlet.image_url}
          alt={outlet.name}
          className="w-full h-40 object-cover rounded-lg mb-3"
        />
      ) : (
        <div className="w-full h-40 bg-brown-600/10 rounded-lg mb-3 flex items-center justify-center">
          <span className="text-brown-600 text-2xl">🍱</span>
        </div>
      )}
      <div className="flex items-start justify-between gap-2 mb-1">
        <h3 className="font-display font-bold text-lg text-charcoal-900">{outlet.name}</h3>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
            open
              ? 'bg-green-500/10 text-green-600 border border-green-500/20'
              : 'bg-red-500/10 text-red-600 border border-red-500/20'
          )}
        >
          {open ? 'Open now' : outlet.is_paused ? 'Paused' : 'Closed now'}
        </span>
      </div>
      {outlet.location && (
        <p className="text-sm text-brown-600 mb-1">
          <span className="mr-1">📍</span>{outlet.location}
        </p>
      )}
      <p className="text-xs text-brown-500 mb-3">
        {formatTime(outlet.opening_time)} – {formatTime(outlet.closing_time)}
      </p>
      <Link to={`/outlets/${outlet.id}`} className="block w-full text-center btn-primary">
        View Menu
      </Link>
    </article>
  )
}
