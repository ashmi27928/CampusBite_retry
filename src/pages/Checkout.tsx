import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useCart } from '@/contexts/CartContext'
import { useSlots } from '@/hooks/useSlots'
import { supabase } from '@/lib/supabase'
import { getOutlet } from '@/services/outlets'
import { campusDate, formatDateTime, formatPrice } from '@/lib/utils'
import { Button } from '@/components/ui/Button'

export function Checkout() {
  const [searchParams] = useSearchParams()
  const outletId = searchParams.get('outlet')
  const { cart, clearCart, subtotal } = useCart()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [date, setDate] = useState(campusDate())
  const [slotStart, setSlotStart] = useState('')
  const { data: slots = [], isLoading: slotsLoading, error: slotsError, refetch } = useSlots(outletId, date)
  const { data: outlet } = useQuery({
    queryKey: ['outlet', outletId],
    queryFn: () => getOutlet(outletId!),
    enabled: !!outletId,
  })

  if (!outletId || cart.outlet_id !== outletId || cart.items.length === 0) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center pt-16">
        <h2 className="text-red-600 font-bold text-lg mb-4">Your cart has no items from this outlet.</h2>
        <Button asChild>
          <Link to="/outlets">Back to outlets</Link>
        </Button>
      </div>
    )
  }

  // Items cook in parallel; place_order applies the same rule
  const prepMinutes = Math.max(...cart.items.map((i) => i.preparation_minutes_snapshot ?? 15))
  const openSlots = slots.filter(
    (s) => s.remaining > 0 && new Date(s.slot_start).getTime() >= Date.now() + prepMinutes * 60_000
  )

  const handlePlaceOrder = async () => {
    setLoading(true)
    setError('')
    const { data: orderId, error: orderError } = await supabase.rpc('place_order', {
      p_outlet_id: outletId,
      p_slot_start: slotStart,
      p_items: cart.items.map((i) => ({ menu_item_id: i.menu_item_id, quantity: i.quantity })),
      p_expected_total: subtotal,
    })
    setLoading(false)
    if (orderError) {
      setError(orderError.message)
      setSlotStart('')
      void refetch()
      return
    }
    navigate(`/student/orders/${orderId}`, { replace: true })
    clearCart()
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
              Estimated prep: ~{prepMinutes} min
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
                <label htmlFor="pickup-date" className="block text-sm font-medium text-brown-700 mb-1">Pickup date</label>
                <input
                  id="pickup-date"
                  type="date"
                  className="input"
                  min={campusDate()}
                  max={campusDate(6)}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value)
                    setSlotStart('')
                  }}
                />
              </div>
              <div>
                <label htmlFor="pickup-slot" className="block text-sm font-medium text-brown-700 mb-1">Pickup time slot</label>
                <select
                  id="pickup-slot"
                  className="input"
                  value={slotStart}
                  onChange={(e) => setSlotStart(e.target.value)}
                  disabled={openSlots.length === 0}
                >
                  <option value="">
                    {slotsLoading ? 'Loading slots...' : openSlots.length ? 'Choose a time' : outlet?.is_paused ? 'Not taking new orders right now' : 'No slots left on this date'}
                  </option>
                  {openSlots.map((s) => (
                    <option key={s.slot_start} value={s.slot_start}>
                      {formatDateTime(s.slot_start)} ({s.remaining} left)
                    </option>
                  ))}
                </select>
                {slotsError && (
                  <p role="alert" className="mt-1 text-sm text-red-600">
                    Could not load slots.{' '}
                    <button className="underline" onClick={() => refetch()}>Try again</button>
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="card p-6">
            <h2 className="font-display font-bold text-lg text-charcoal-900 mb-1">Payment method</h2>
            <div className="space-y-3">
              <label className="flex items-center gap-3 p-3 border border-brown-600/20 rounded-lg cursor-pointer hover:bg-brown-50">
                <input type="radio" name="payment" defaultChecked className="accent-orange-500" />
                <span className="text-brown-700 font-medium">Pay at pickup</span>
                <span className="ml-auto text-sm text-brown-500">Pay {formatPrice(subtotal)} at the counter</span>
              </label>
              <label className="flex items-center gap-3 p-3 border border-brown-600/20 rounded-lg opacity-60">
                <input type="radio" name="payment" disabled />
                <span className="text-brown-700 font-medium">Pay online (Razorpay)</span>
                <span className="ml-auto text-sm text-brown-500">Coming soon</span>
              </label>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-lg bg-red-500/10 p-3 text-red-600 text-sm border border-red-500/20">
              {error}
            </div>
          )}

          <Button
            className="w-full btn-primary"
            onClick={handlePlaceOrder}
            disabled={loading || !slotStart}
          >
            {loading ? 'Placing order...' : 'Place Order — Pay at Pickup'}
          </Button>
        </div>
      </div>
    </div>
  )
}
