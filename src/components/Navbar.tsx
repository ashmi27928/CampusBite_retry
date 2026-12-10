import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'

interface NavbarProps {
  cartCount?: number
}

export function Navbar({ cartCount = 0 }: NavbarProps) {
  const { user, signOut } = useAuth()

  return (
    <nav className="sticky top-0 z-50 bg-white border-b border-brown-600/20">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-9 h-9 bg-orange-500 rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-xl">C</span>
            </div>
            <span className="font-display font-bold text-xl text-charcoal-900 tracking-tight">CampusBite</span>
          </Link>

          <div className="hidden md:flex gap-6 text-sm font-medium text-charcoal-900">
            <Link to="/" className="hover:text-orange-500 transition">Home</Link>
            <Link to="/outlets" className="hover:text-orange-500 transition">Explore Outlets</Link>
            <Link to="/cart" className="hover:text-orange-500 transition">
              Cart
              <span className="bg-orange-100 text-orange-700 text-xs px-2 py-0.5 rounded-full">{cartCount}</span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3">
                <span className="text-sm text-brown-600 hidden sm:block">{user.email}</span>
                <button
                  onClick={signOut}
                  className="text-sm text-red-500 hover:text-red-600 font-medium"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="flex gap-3">
                <Link to="/login" className="text-sm text-brown-600 hover:text-orange-500">
                  Log in
                </Link>
                <Link to="/register" className="btn-primary text-sm">
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  )
}
