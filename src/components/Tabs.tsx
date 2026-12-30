import { useEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'

/** The pages of the outlet or admin area. Scrolls sideways on small phones. */
export function Tabs({ label, links }: { label: string; links: [to: string, label: string][] }) {
  const nav = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  useEffect(() => { nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [pathname])
  return (
    <nav ref={nav} aria-label={label} className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl overflow-x-auto px-2 [scrollbar-width:none]">
        {links.map(([to, name], i) => (
          <NavLink
            key={to}
            to={to}
            end={i === 0}
            className={({ isActive }) => cn('flex min-h-12 shrink-0 items-center border-b-2 px-3 font-medium transition-colors', isActive ? 'border-primary font-semibold text-primary-dark' : 'border-transparent text-ink-soft hover:text-ink')}
          >
            {name}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
