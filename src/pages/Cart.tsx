import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '@/contexts/CartContext'
import { formatPrice } from '@/lib/utils'
import { Button } from '@/components/ui/Button'

export function CartPage() {
  const { cart, increaseQuantity, decreaseQuantity, removeItem, clearCart, subtotal, itemCount, isEmpty } = useCart()
  const navigate = useNavigate()

  if (isEmpty) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center pt-16">
        <div className="text-brown-600/50 text-6xl mb-4">🛒</div>
        <h2 className="font-display font-bold text-lg text-charcoal-900 mb-2">Your cart is empty</h2>
        <p className="text-brown-500 text-sm mb-8">Add some food to get started.</p>
        <Button asChild>
          <Link to="/outlets">Explore Outlets</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-charcoal-900">Your Cart</h1>
        <span className="text-sm text-brown-500">{itemCount} item{itemCount !== 1 ? 's' : ''}</span>
      </div>

      <div className="space-y-4">
        {cart.items.map((item) => (
          <div
            key={item.menu_item_id}
            className="card flex items-center justify-between"
          >
            <div className="flex flex-col">
              <h3 className="font-bold text-brown-900">{item.item_name_snapshot}</h3>
              <p className="text-sm text-brown-500">{formatPrice(item.unit_price_snapshot)} each</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => decreaseQuantity(item.menu_item_id)}
                aria-label={`Remove one ${item.item_name_snapshot}`}
                className="p-2 border border-brown-600/20 rounded-lg hover:bg-brown-50 text-brown-600"
              >
                −
              </button>
              <span className="w-8 text-center font-medium">{item.quantity}</span>
              <button
                onClick={() => increaseQuantity(item.menu_item_id)}
                aria-label={`Add one ${item.item_name_snapshot}`}
                className="p-2 border border-brown-600/20 rounded-lg hover:bg-brown-50 text-brown-600"
              >
                +
              </button>
            </div>
            <div className="text-right">
              <p className="font-bold text-brown-900">{formatPrice(item.unit_price_snapshot * item.quantity)}</p>
              <button
                onClick={() => removeItem(item.menu_item_id)}
                className="text-xs text-red-500 hover:text-red-600 mt-1"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 card p-6">
        <div className="flex justify-between mb-4">
          <span className="text-brown-600">Subtotal</span>
          <span className="font-bold text-brown-900">{formatPrice(subtotal)}</span>
        </div>
        <div className="flex justify-between mb-2">
          <span className="text-brown-600 text-sm">Platform fee</span>
          <span className="text-brown-500 text-sm">₹0.00</span>
        </div>
        <div className="border-t border-brown-600/20 pt-4 flex justify-between">
          <span className="font-display font-bold text-lg text-charcoal-900">Total</span>
          <span className="font-display font-bold text-lg text-orange-500">{formatPrice(subtotal)}</span>
        </div>
      </div>

      <div className="mt-6">
        <Button
          className="w-full"
          onClick={() => {
            if (cart.outlet_id) navigate(`/checkout?outlet=${cart.outlet_id}`)
          }}
        >
          Proceed to Checkout
        </Button>
        <button
          onClick={clearCart}
          className="w-full btn-ghost mt-3 text-sm"
        >
          Clear cart
        </button>
      </div>
    </div>
  )
}
