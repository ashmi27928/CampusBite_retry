import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'

export function Navbar() {
  const { user, role, signOut } = useAuth()
  const { itemCount } = useCart()
  const navigate = useNavigate()

  const links = (
    <>
      <Link to="/" className="hover:text-orange-500 transition">Home</Link>
      <Link to="/outlets" className="hover:text-orange-500 transition">Outlets</Link>
      {user && <Link to="/student/orders" className="hover:text-orange-500 transition">My Orders</Link>}
      {role === 'vendor' && <Link to="/vendor" className="hover:text-orange-500 transition">Vendor</Link>}
      {role === 'admin' && <Link to="/admin" className="hover:text-orange-500 transition">Admin</Link>}
      <Link to="/cart" className="hover:text-orange-500 transition">
        Cart
        {itemCount > 0 && (
          <span className="ml-1 bg-orange-500 text-white text-xs px-1.5 py-0.5 rounded-full">{itemCount}</span>
        )}
      </Link>
    </>
  )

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

          <div className="hidden md:flex gap-6 text-sm font-medium text-charcoal-900">{links}</div>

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
        <div className="flex md:hidden justify-between gap-3 pb-3 text-sm font-medium text-charcoal-900">{links}</div>
      </div>
    </nav>
  )
}
