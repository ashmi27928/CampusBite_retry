import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useCart } from '@/contexts/CartContext'
import { useSlots } from '@/hooks/useSlots'
import { supabase } from '@/lib/supabase'
import { getMenuItems, getOutlet } from '@/services/outlets'
import { campusDate, campusHour, cn, dayLabel, errorText, formatPrice, pickupParts } from '@/lib/utils'
import { PickupTime } from '@/components/OrderCard'
import { NoShowNotice } from '@/components/NoShowNotice'
import { PageHead } from '@/components/PageHead'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'

const dayParts = [
  { label: 'After midnight', from: 0, to: 5 },
  { label: 'Morning', from: 5, to: 12 },
  { label: 'Afternoon', from: 12, to: 17 },
  { label: 'Evening', from: 17, to: 24 },
]

export function Checkout() {
  const [searchParams] = useSearchParams()
  const outletId = searchParams.get('outlet')
  const { cart, clearCart, setNote, updateFromMenu, subtotal } = useCart()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [chosenDate, setDate] = useState(campusDate())
  const date = chosenDate < campusDate() ? campusDate() : chosenDate // left open past midnight
  const [slotStart, setSlotStart] = useState('')
  const { data: slots = [], isLoading: slotsLoading, error: slotsError, refetch } = useSlots(outletId, date)
  const { data: outlet } = useQuery({
    queryKey: ['outlet', outletId],
    queryFn: () => getOutlet(outletId!),
    enabled: !!outletId,
  })

  if (!outletId || cart.outlet_id !== outletId || cart.items.length === 0) {
    return (
      <EmptyState title="Your cart has no items from this outlet" hint="Add something from its menu first.">
        <Button asChild><Link to="/outlets">See outlets</Link></Button>
      </EmptyState>
    )
  }

  // Items cook in parallel; place_order applies the same rule
  const prepMinutes = Math.max(...cart.items.map((i) => i.preparation_minutes_snapshot ?? 15))
  const slotTimes = slots
    .filter((s) => new Date(s.slot_start).getTime() >= Date.now() + prepMinutes * 60_000)
    .map((s) => ({ ...s, ...pickupParts(s.slot_start), hour: campusHour(s.slot_start) }))
  const hasOpenSlot = slotTimes.some((s) => s.remaining > 0)
  const chosen = slotTimes.find((s) => s.slot_start === slotStart)

  const handlePlaceOrder = async () => {
    if (!chosen) {
      setError('Choose a pickup time first')
      document.querySelector<HTMLInputElement>('[name=pickup-slot]:enabled')?.focus()
      return
    }
    setLoading(true)
    setError('')
    const { data: orderId, error: orderError } = await supabase.rpc('place_order', {
      p_outlet_id: outletId,
      p_slot_start: chosen.slot_start,
      p_items: cart.items.map((i) => ({ menu_item_id: i.menu_item_id, quantity: i.quantity })),
      p_expected_total: subtotal,
      p_request_id: cart.request_id,
      p_note: cart.note,
    })
    if (orderError) {
      const message = errorText(orderError)
      if (message !== orderError.message) {
        // The order may have been saved. The cart's request_id makes trying again safe.
        setError('No connection. Try again, you won’t get two orders.')
      } else {
        const menu = await getMenuItems(outletId).catch(() => null)
        if (menu) updateFromMenu(menu)
        const gone = menu ? cart.items.filter((i) => !menu.some((m) => m.id === i.menu_item_id)).map((i) => i.item_name_snapshot) : []
        setError(gone.length ? `No longer on the menu: ${gone.join(', ')}. Go back to your cart and remove it.` : message)
        void refetch()
      }
      setLoading(false)
      return
    }
    navigate(`/student/orders/${orderId}`, { replace: true, state: { chose: chosen.slot_start } })
    clearCart()
  }

  return (
    <>
      <PageHead title="When will you collect it?" back={{ to: '/cart', label: 'Back to cart' }}>
        From {cart.outlet_name}. This order needs about {prepMinutes} minutes to prepare.
      </PageHead>
      <div className="page lg:grid lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-x-12">
      <div className="min-w-0">
      <NoShowNotice className="mb-6" />
      <fieldset className="min-w-0">
        <legend className="mb-2.5 text-lg font-bold">Day</legend>
        <div className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-1">
          {[0, 1, 2, 3, 4, 5, 6].map((days) => campusDate(days)).map((day) => (
            <label key={day} className="choice min-h-11 shrink-0 snap-start px-4">
              <input
                type="radio"
                name="pickup-day"
                className="sr-only"
                checked={date === day}
                onChange={() => {
                  setDate(day)
                  setSlotStart('')
                }}
              />
              {dayLabel(day)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6 min-w-0">
        <legend className="mb-2.5 text-lg font-bold">Time</legend>
        {slotsLoading ? (
          <div role="status" aria-label="Loading times"><Skeleton className="h-48" /></div>
        ) : slotsError ? (
          <p role="alert" className="card text-red-700">
            Could not load times.{' '}
            <button className="py-2 font-medium underline" onClick={() => refetch()}>Try again</button>
          </p>
        ) : !hasOpenSlot ? (
          <p className="card text-ink-soft">
            {outlet?.is_paused ? 'Not taking new orders right now' : 'No times left on this day. Try another day.'}
          </p>
        ) : (
          <div className="space-y-5">
            {dayParts.map(({ label, from, to }) => {
              const times = slotTimes.filter((s) => s.hour >= from && s.hour < to)
              if (times.length === 0) return null
              return (
                <div key={label} role="group" aria-label={label}>
                  <p className="mb-2 text-sm text-ink-soft">{label}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {times.map((s, i) => (
                      <label
                        key={s.slot_start}
                        // Four quarters per row, so each row is one hour
                        style={i === 0 ? { gridColumnStart: Math.floor(Number(s.time.split(':')[1]) / 15) + 1 } : undefined}
                        className={cn('choice min-h-12 flex-col', s.remaining <= 0 && 'cursor-not-allowed border-transparent bg-transparent text-ink-soft hover:border-transparent')}
                      >
                        <input
                          type="radio"
                          name="pickup-slot"
                          className="sr-only"
                          disabled={s.remaining <= 0}
                          checked={slotStart === s.slot_start}
                          onChange={() => {
                            setSlotStart(s.slot_start)
                            setError('')
                          }}
                        />
                        <span className="tabular-nums leading-tight">
                          {s.time}<span className="sr-only"> {s.period}</span>
                        </span>
                        {s.remaining <= 5 && <span className="text-xs">{s.remaining > 0 ? `${s.remaining} left` : 'Full'}</span>}
                      </label>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </fieldset>

      <label className="mt-6 block text-lg font-bold">Note for the kitchen (optional)
        <input
          value={cart.note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={140}
          autoComplete="off"
          aria-describedby="note-hint"
          className="input mt-2 font-normal"
        />
      </label>
      <p id="note-hint" className="mt-1.5 text-sm text-ink-soft">For example, less spicy. The outlet will try, but can’t promise. If you have an allergy, ask at the counter before you eat.</p>
      </div>

      <section className="mt-8 lg:sticky lg:top-24 lg:mt-0">
        <h2 className="mb-2.5 text-lg">Your order</h2>
        <div className="card">
          {chosen && (
            <div className="mb-4 border-b border-dashed border-line pb-4">
              <p className="mb-1 text-sm text-ink-soft">Collect at</p>
              <PickupTime {...chosen} />
            </div>
          )}
          <ul className="space-y-1">
            {cart.items.map((item) => (
              <li key={item.menu_item_id} className="flex justify-between gap-4">
                <span className="min-w-0 break-words">{item.quantity} {item.item_name_snapshot}</span>
                <span className="tabular-nums">{formatPrice(item.unit_price_snapshot * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between border-t border-dashed border-line pt-3 font-bold">
            <span>Total</span><span className="tabular-nums">{formatPrice(subtotal)}</span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">Pay at the counter when you collect, in cash or with the outlet’s UPI QR.</p>
          <p className="text-sm text-ink-soft">Online payment: coming soon</p>
        </div>
      </section>

      <div className="on-dark action-bar mt-6 lg:col-span-2">
        <div className="min-w-0" role="status">
          {error ? (
            <p className="font-semibold text-white">{error}</p>
          ) : chosen ? (
            <p className="leading-tight">
              <span className="text-lg font-bold tabular-nums">{chosen.time} {chosen.period}</span>
              <span className="block text-sm">{dayLabel(date)}</span>
            </p>
          ) : (
            <p>No time chosen yet</p>
          )}
        </div>
        <Button variant="accent" className="shrink-0" onClick={handlePlaceOrder} disabled={loading}>
          {loading ? 'Placing order…' : 'Place order'}
        </Button>
      </div>
      </div>
    </>
  )
}
