import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useCart } from '@/contexts/CartContext'
import { useSlots } from '@/hooks/useSlots'
import { supabase } from '@/lib/supabase'
import { getMenuItems, getOutlet } from '@/services/outlets'
import { flamesForTime } from '@/lib/burner'
import { campusDate, campusHour, cn, dayInText, dayLabel, errorText, formatPrice, pickupParts } from '@/lib/utils'
import { Burner } from '@/components/Burner'
import { RollingTime } from '@/components/RollingTime'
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
  const { cart, clearCart, updateFromMenu, subtotal } = useCart()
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
    if (!slotStart) {
      setError('Choose a pickup time first')
      document.querySelector<HTMLInputElement>('[name=pickup-slot]:enabled')?.focus()
      return
    }
    setLoading(true)
    setError('')
    const { data: orderId, error: orderError } = await supabase.rpc('place_order', {
      p_outlet_id: outletId,
      p_slot_start: slotStart,
      p_items: cart.items.map((i) => ({ menu_item_id: i.menu_item_id, quantity: i.quantity })),
      p_expected_total: subtotal,
      p_request_id: cart.request_id,
    })
    if (orderError) {
      const message = errorText(orderError)
      if (message !== orderError.message) {
        // The order may have been saved. The cart's request_id makes trying again safe.
        setError('No connection. Try again, you won’t get two orders.')
      } else {
        const menu = await getMenuItems(outletId).catch(() => null)
        if (menu) updateFromMenu(menu)
        setError(message)
        void refetch()
      }
      setLoading(false)
      return
    }
    navigate(`/student/orders/${orderId}`, { replace: true })
    clearCart()
  }

  return (
    <>
      <PageHead title="When will you collect it?" back={{ to: '/cart', label: 'Back to cart' }}>
        From {cart.outlet_name}. This order needs about {prepMinutes} minutes to prepare.
      </PageHead>
      <div className="page lg:grid lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-x-12">
      <div className="min-w-0">
      <fieldset className="min-w-0">
        <legend className="mb-3 font-display text-2xl font-extrabold leading-none [font-stretch:112%]">Day</legend>
        <div className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-1">
          {[0, 1, 2, 3, 4, 5, 6].map(campusDate).map((day) => (
            <label key={day} className="choice min-h-12 shrink-0 snap-start px-5 font-semibold">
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
        <legend className="mb-3 font-display text-2xl font-extrabold leading-none [font-stretch:112%]">Time</legend>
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
                  <p className="mb-2 text-ink-soft">{label}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {times.map((s, i) => (
                      <label
                        key={s.slot_start}
                        // Four quarters per row, so each row is one hour
                        style={i === 0 ? { gridColumnStart: Math.floor(Number(s.time.split(':')[1]) / 15) + 1 } : undefined}
                        className={cn('choice min-h-14 flex-col', s.remaining <= 0 && 'cursor-not-allowed border-transparent bg-transparent text-ink-soft hover:border-transparent')}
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
                        <span className="text-lg font-semibold tabular-nums leading-tight">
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
      </div>

      <section className="mt-8 lg:sticky lg:top-24 lg:mt-0">
        <Burner lit={chosen ? flamesForTime(chosen.time) : 0} className="mb-8 hidden w-full text-primary lg:block">
          {chosen ? (
            <p>
              <span className="text-[3.75rem] leading-none"><RollingTime time={chosen.time} /></span>
              <span className="block text-lg font-semibold">{chosen.period}, {dayInText(dayLabel(date))}</span>
            </p>
          ) : <p className="px-8 text-xl font-semibold">Choose a pickup time</p>}
        </Burner>
        <h2 className="mb-2 text-2xl">Your order</h2>
        <div className="card">
          <ul className="space-y-1">
            {cart.items.map((item) => (
              <li key={item.menu_item_id} className="flex justify-between gap-4">
                <span className="min-w-0 break-words">{item.quantity} {item.item_name_snapshot}</span>
                <span className="tabular-nums">{formatPrice(item.unit_price_snapshot * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between border-t-2 border-ink pt-3 text-lg font-bold">
            <span>Total</span><span className="tabular-nums">{formatPrice(subtotal)}</span>
          </p>
          <p className="mt-1 text-ink-soft">Pay at the counter when you collect, in cash or with the outlet’s UPI QR.</p>
          <p className="text-ink-soft">Online payment: coming soon</p>
        </div>
      </section>

      <div className="on-dark action-bar mt-6 lg:col-span-2">
        <div className="min-w-0" role="status">
          {error ? (
            <p className="font-semibold text-white">{error}</p>
          ) : chosen ? (
            <div className="flex items-center gap-3">
              <Burner lit={flamesForTime(chosen.time)} jets={20} className="w-12 text-primary-pale max-[359px]:hidden lg:hidden" />
              <p className="leading-tight">
                <span className="text-2xl"><RollingTime time={chosen.time} /></span> <span className="font-semibold">{chosen.period}</span>
                <span className="block text-sm">{dayLabel(date)}</span>
              </p>
            </div>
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
