import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useCart } from '@/contexts/CartContext'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { formatPrice, formatTime } from '@/lib/utils'
import { Button } from '@/components/ui/Button'

export function Checkout() {
  const [searchParams] = useSearchParams()
  const outletId = searchParams.get('outlet')
  const { cart, clearCart, subtotal } = useCart()
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (!outletId || cart.outlet_id !== outletId) {
    setError('Cart outlet mismatch. Please add items from the selected outlet again.')
  }

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center pt-16">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center pt-16">
        <h2 className="text-red-600 font-bold text-lg mb-2">{error}</h2>
        <Button asChild>
          <Link to="/outlets">Back to outlets</Link>
        </Button>
      </div>
    )
  }

  const handlePlaceOrder = async (paymentMethod: 'ONLINE' | 'PAY_AT_PICKUP') => {
    setLoading(true)
    setError('')

    try {
      if (!user || !profile) throw new Error('Please log in to place an order')

      // Calculate total prep time from cart items
      const prepMinutes = cart.items.reduce(
        (sum, i) => sum + ((i.preparation_minutes_snapshot ?? 15) * i.quantity),
        0
      )

      // Create order
      const orderNumber = `CB-${Date.now().toString(36).toUpperCase()}`
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert({
          order_number: orderNumber,
          student_id: profile.id,
          outlet_id: cart.outlet_id,
          subtotal: subtotal,
          total_amount: subtotal,
          payment_method: paymentMethod,
          payment_status: paymentMethod === 'ONLINE' ? 'PENDING' : 'PENDING',
          order_status: 'PLACED',
          scheduled_pickup_at: new Date(Date.now() + prepMinutes * 60 * 1000).toISOString(),
        })
        .select()
        .single()

      if (orderError) throw orderError

      // Create order items
      await supabase.from('order_items').insert(
        cart.items.map((item) => ({
          order_id: order.id,
          menu_item_id: item.menu_item_id,
          item_name_snapshot: item.item_name_snapshot,
          unit_price_snapshot: item.unit_price_snapshot,
          quantity: item.quantity,
          preparation_minutes_snapshot: item.preparation_minutes_snapshot,
          total_price: item.unit_price_snapshot * item.quantity,
        }))
      )

      // Clear cart on success
      clearCart()

      navigate(`/student/orders/${order.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to place order')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-charcoal-900">Checkout</h1>
        <Link to="/cart" className="text-sm text-brown-500 hover:text-orange-500">
          ← Back to cart
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Order Summary */}
        <div className="lg:col-span-1 space-y-6">
          <div className="card p-6 sticky top-6">
            <h2 className="font-display font-bold text-lg text-charcoal-900 mb-4">Order Summary</h2>
            <div className="space-y-3 mb-6">
              {cart.items.map((item) => (
                <div key={item.menu_item_id} className="flex justify-between items-start text-sm">
                  <div>
                    <p className="font-medium text-brown-900">{item.item_name_snapshot}</p>
                    <p className="text-xs text-brown-500">×{item.quantity}</p>
                  </div>
                  <p className="font-medium text-brown-900">
                    {formatPrice(item.unit_price_snapshot * item.quantity)}
                  </p>
                </div>
              ))}
            </div>
            <div className="border-t border-brown-600/20 pt-3 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-brown-600">Subtotal</span>
                <span className="text-brown-900">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold">
                <span className="text-brown-600">Total</span>
                <span className="text-orange-500">{formatPrice(subtotal)}</span>
              </div>
            </div>
            <p className="text-xs text-brown-400 mt-3">
              Estimated prep: ~{prepMinutesDisplay} min
            </p>
          </div>
        </div>

        {/* Checkout Form */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-6">
            <h2 className="font-display font-bold text-lg text-charcoal-900 mb-1">Pickup details</h2>
            <p className="text-brown-500 text-sm mb-4">
              Your order will be prepared for collection at {cart.outlet_name}.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-brown-700 mb-1">Pickup date</label>
                <input type="date" className="input" defaultValue={new Date().toISOString().split('T')[0]} />
              </div>
              <div>
                <label className="block text-sm font-medium text-brown-700 mb-1">Pickup time slot</label>
                <select className="input">
                  <option>12:00 PM – 12:15 PM</option>
                  <option>12:15 PM – 12:30 PM</option>
                  <option>12:30 PM – 12:45 PM</option>
                  <option>1:00 PM – 1:15 PM</option>
                  <option>1:15 PM – 1:30 PM</option>
                  <option>1:30 PM – 1:45 PM</option>
                </select>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <h2 className="font-display font-bold text-lg text-charcoal-900 mb-1">Payment method</h2>
            <div className="space-y-3">
              <label className="flex items-center gap-3 p-3 border border-brown-600/20 rounded-lg cursor-pointer hover:bg-brown-50">
                <input type="radio" name="payment" defaultChecked className="accent-orange-500" />
                <span className="text-brown-700 font-medium">Pay at pickup</span>
                <span className="ml-auto text-sm text-brown-500">Pay ₹{formatPrice(subtotal).replace('₹', '')} at the counter</span>
              </label>
              <label className="flex items-center gap-3 p-3 border border-brown-600/20 rounded-lg cursor-pointer hover:bg-brown-50">
                <input type="radio" name="payment" className="accent-orange-500" />
                <span className="text-brown-700 font-medium">Pay online (Razorpay)</span>
                <span className="ml-auto text-sm text-brown-500">Secure payment gateway</span>
              </label>
            </div>
            <p className="text-xs text-brown-400 mt-3">
              Mock mode: online payments are simulated in development.
            </p>
          </div>

          {error && (
            <div className="rounded-lg bg-red-500/10 p-3 text-red-600 text-sm border border-red-500/20">
              {error}
            </div>
          )}

          <Button
            className="w-full btn-primary"
            onClick={() => handlePlaceOrder('PAY_AT_PICKUP')}
            disabled={loading}
          >
            {loading ? 'Placing order...' : 'Place Order — Pay at Pickup'}
          </Button>
        </div>
      </div>
    </div>
  )
}

// Helper computed inline
const prepMinutesDisplay = 0
