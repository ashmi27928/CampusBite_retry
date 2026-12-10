import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { getOutlet } from '@/services/outlets'
import { getMenuItems } from '@/services/outlets'
import { useCart } from '@/contexts/CartContext'
import { formatPrice } from '@/lib/utils'
import { Button } from '@/components/ui/Button'

export default function OutletDetail() {
  const { outletId } = useParams()
  const { addItem, switchOutletConfirmation, cart } = useCart()

  const { data: outlet, isLoading: outletLoading } = useQuery({
    queryKey: ['outlet', outletId],
    queryFn: () => getOutlet(outletId!),
    enabled: !!outletId,
  })

  const { data: menuItems = [], isLoading: menuLoading } = useQuery({
    queryKey: ['menu-items', outletId],
    queryFn: () => getMenuItems(outletId!),
    enabled: !!outletId,
  })

  if (outletLoading || menuLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center pt-16">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    )
  }

  if (!outlet) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center pt-16">
        <h2 className="text-red-600 font-bold text-lg">Outlet not found</h2>
      </div>
    )
  }

  const handleAddItem = (item: any) => {
    // If cart has items from another outlet, ask for confirmation
    if (cart.outlet_id && cart.outlet_id !== outlet.id && cart.items.length > 0) {
      if (!switchOutletConfirmation(item.outlet_id ?? outlet.id, outlet.name)) return
    }

    addItem({
      menu_item_id: item.id,
      item_name_snapshot: item.name,
      unit_price_snapshot: item.price,
      quantity: 1,
      preparation_minutes_snapshot: item.preparation_minutes,
      outlet_id: outlet.id,
      outlet_name: outlet.name,
    })
  }

  // Group menu items by category
  const categories: Record<string, any[]> = {}
  menuItems.forEach((item) => {
    const cat = item.menu_categories?.name || 'Other'
    if (!categories[cat]) categories[cat] = []
    categories[cat].push(item)
  })

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <nav className="mb-6">
        <Link to="/outlets" className="text-sm text-brown-500 hover:text-orange-500">
          ← Back to outlets
        </Link>
      </nav>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Outlet header */}
        <div className="lg:w-1/3">
          {outlet.banner_url ? (
            <img src={outlet.banner_url} alt={outlet.name} className="w-full h-48 object-cover rounded-xl mb-4" />
          ) : (
            <div className="w-full h-48 bg-brown-600/10 rounded-xl mb-4 flex items-center justify-center">
              <span className="text-brown-600 text-4xl">🏪</span>
            </div>
          )}
          <h1 className="font-display text-2xl font-bold text-charcoal-900 mb-1">{outlet.name}</h1>
          <p className="text-brown-600 mb-2">{outlet.location || 'Campus location'}</p>
          <p className="text-sm text-brown-500 mb-4">
            {formatTime(outlet.opening_time)} – {formatTime(outlet.closing_time)}
          </p>
          <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium border ${
            outlet.is_active
              ? 'bg-green-500/10 text-green-600 border-green-500/20'
              : 'bg-red-500/10 text-red-600 border-red-500/20'
          }`}>
            {outlet.is_active ? 'Accepting orders' : 'Closed'}
          </span>
        </div>

        {/* Menu */}
        <div className="lg:w-2/3 space-y-6">
          <h2 className="font-display text-xl font-bold text-charcoal-900">Menu</h2>
          {Object.entries(categories).map(([categoryName, items]) => (
            <div key={categoryName} className="space-y-3">
              <h3 className="font-display font-semibold text-brown-700 border-b border-brown-600/20 pb-2">
                {categoryName}
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {items.map((item) => (
                  <div key={item.id} className="card p-4">
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="font-bold text-brown-900">{item.name}</h3>
                      <span className="font-medium text-orange-600">{formatPrice(item.price)}</span>
                    </div>
                    {item.description && (
                      <p className="text-sm text-brown-500 mb-3">{item.description}</p>
                    )}
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-medium rounded-full px-2 py-0.5 ${
                          item.is_available
                            ? 'bg-green-500/10 text-green-600'
                            : 'bg-red-500/10 text-red-600'
                        }`}
                      >
                        {item.is_available ? 'Available' : 'Unavailable'}
                      </span>
                      <button
                        onClick={() => handleAddItem(item)}
                        disabled={!item.is_available}
                        className="ml-2 btn-primary text-xs py-2 px-3 disabled:opacity-50"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cart drawer hint */}
      {cart.items.length > 0 && (
        <div className="mt-8 card p-4 flex items-center justify-between bg-brown-50">
          <div>
            <p className="text-brown-600 text-sm mb-1">Cart: {cart.items.reduce((s, i) => s + i.quantity, 0)} items</p>
            <p className="font-bold text-brown-900">{formatPrice(cart.items.reduce((s, i) => s + i.unit_price_snapshot * i.quantity, 0))}</p>
          </div>
          <Button asChild>
            <Link to="/cart">View Cart</Link>
          </Button>
        </div>
      )}
    </div>
  )
}

function formatTime(timeString: string | null) {
  if (!timeString) return '--'
  const [hours, minutes] = timeString.split(':')
  const h = parseInt(hours, 10)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const displayHour = h % 12 === 0 ? 12 : h % 12
  return `${displayHour}:${minutes} ${ampm}`
}
