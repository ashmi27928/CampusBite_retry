import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'

interface NavbarProps {}

export function Navbar() {
  const { user, signOut } = useAuth()
  const { itemCount } = useCart()
  const navigate = useNavigate()

  return (
    <nav className="sticky top-0 z-50 bg-white border-b border-brown-600/20">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2"
          >
            <div className="w-9 h-9 bg-orange-500 rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-xl">C</span>
            </div>
            <span className="font-display font-bold text-xl text-charcoal-900 tracking-tight">CampusBite</span>
          </button>

          <div className="hidden md:flex gap-6 text-sm font-medium text-charcoal-900">
            <button
              onClick={() => navigate('/')}
              className="hover:text-orange-500 transition"
            >
              Home
            </button>
            <button
              onClick={() => navigate('/outlets')}
              className="hover:text-orange-500 transition"
            >
              Explore Outlets
            </button>
            {user && (
              <button
                onClick={() => navigate('/student/orders')}
                className="hover:text-orange-500 transition"
              >
                My Orders
              </button>
            )}
            <button
              onClick={() => navigate('/cart')}
              className="hover:text-orange-500 transition relative"
            >
              Cart
              <span className="absolute -top-1 -right-1 bg-orange-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                {itemCount}
              </span>
            </button>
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
                <button
                  onClick={() => navigate('/login')}
                  className="text-sm text-brown-600 hover:text-orange-500"
                >
                  Log in
                </button>
                <button
                  onClick={() => navigate('/register')}
                  className="btn-primary text-sm"
                >
                  Register
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  )
}
