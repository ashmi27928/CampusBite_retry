import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ChefHat, ClipboardList, ShoppingBag, SlidersHorizontal, Store } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { cn } from '@/lib/utils'

/** Whether the page has moved a little from the top. */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 60)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  return scrolled
}

export function Navbar() {
  const { user, role, signOut } = useAuth()
  const { itemCount } = useCart()
  const landing = useLocation().pathname === '/' && !user
  const scrolled = useScrolled()
  const overVideo = landing && !scrolled

  const links = [
    { to: '/outlets', label: 'Outlets', icon: Store },
    { to: '/student/orders', label: 'My orders', icon: ClipboardList },
    role === 'vendor' && { to: '/vendor', label: 'Vendor', icon: ChefHat },
    role === 'admin' && { to: '/admin', label: 'Admin', icon: SlidersHorizontal },
    { to: '/cart', label: 'Cart', icon: ShoppingBag },
  ].filter((l) => !!l)

  return (
      <header className={cn('z-40', landing ? 'fixed inset-x-0 top-0 transition-colors duration-300' : 'relative border-b border-line bg-white md:sticky md:top-0', overVideo && 'on-dark', landing && scrolled && 'border-b border-line bg-white')}>
        <div className={cn('mx-auto flex h-14 items-center justify-between gap-4 md:h-16', 'max-w-6xl', landing ? 'px-5 md:px-4' : 'px-4')}>
          <Link to="/" translate="no" aria-label="nomu" className={cn('flex min-h-11 items-center', overVideo ? 'text-white' : 'text-primary-bright')}>
            <Logo short={landing && scrolled} mark={new URLSearchParams(window.location.search).get('logo') ?? 'colon'} />
          </Link>
          {user ? (
            <div className="flex min-w-0 items-center gap-1 md:order-last">
              <span className="hidden truncate text-sm text-ink-soft lg:block">{user.email}</span>
              <button onClick={signOut} className="btn-ghost shrink-0 px-3 text-sm">Sign out</button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <Link to="/login" className={cn('flex min-h-11 items-center rounded-full px-4 font-semibold hover:underline', overVideo && 'text-white')}>Log in</Link>
              <Link to="/login" className={cn('flex min-h-11 items-center rounded-full px-5 font-semibold', overVideo ? 'bg-white text-ink' : 'bg-ink text-white')}>Sign up</Link>
            </div>
          )}
          {/* One list: a tab bar at the bottom on phones, inline links on wider screens */}
          {user && <nav
            aria-label="Main"
            className="fixed inset-x-0 bottom-0 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:gap-1 md:border-0 md:pb-0"
          >
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => cn(
                  'relative flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs transition-colors active:bg-wash md:h-11 md:flex-none md:flex-row md:gap-2 md:rounded-xl md:px-4 md:text-base',
                  isActive ? 'font-semibold text-primary md:bg-primary-pale md:text-primary-dark' : 'text-ink-soft hover:text-ink'
                )}
              >
                <Icon size={20} strokeWidth={1.75} aria-hidden />
                {label}
                {to === '/cart' && itemCount > 0 && (
                  <span className="absolute left-1/2 top-1.5 ml-2 min-w-5 rounded-full bg-primary px-1 text-center text-xs font-semibold leading-5 text-white md:static md:ml-0">
                    {itemCount}<span className="sr-only"> items</span>
                  </span>
                )}
              </NavLink>
            ))}
          </nav>}
        </div>
      </header>
  )
}
