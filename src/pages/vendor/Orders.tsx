import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/contexts/AuthContext'
import { useOrder, useOutletOrders, useUpdateOrderStatus } from '@/hooks/useOrders'
import { getOutlet, setOutletPaused } from '@/services/outlets'
import { cn, errorText, formatPrice, pickupParts } from '@/lib/utils'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { PickupTime, OrderCard } from '@/components/OrderCard'
import { NotifyButton } from '@/components/NotifyButton'
import { PageHead } from '@/components/PageHead'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { StaleNotice } from '@/components/ui/StaleNotice'
import type { Order } from '@/types/database'

type Status = Order['order_status']

// Mirrors the transitions allowed by update_order_status in the database
const confirmText: Partial<Record<Status, (orderNumber: string) => string>> = {
  UNCOLLECTED: (n) => `Mark order ${n} as not collected?`,
}

const columns: { title: string; statuses: Status[] }[] = [
  { title: 'New', statuses: ['PLACED'] },
  { title: 'In the kitchen', statuses: ['ACCEPTED', 'PREPARING'] },
  { title: 'Ready to collect', statuses: ['READY'] },
]

const actions: Partial<Record<Status, { status: Status; label: string }[]>> = {
  PLACED: [{ status: 'ACCEPTED', label: 'Accept' }, { status: 'REJECTED', label: 'Reject' }],
  ACCEPTED: [{ status: 'PREPARING', label: 'Start preparing' }, { status: 'REJECTED', label: "Can't make it" }],
  PREPARING: [{ status: 'READY', label: 'Mark ready' }, { status: 'REJECTED', label: "Can't make it" }],
  READY: [{ status: 'COLLECTED', label: 'Mark collected' }, { status: 'UNCOLLECTED', label: 'Not collected' }],
}

const reasons: [NonNullable<Order['reject_reason']>, string][] = [['sold_out', 'Sold out'], ['busy', 'Too busy'], ['closing', 'Closing'], ['other', 'Other']]

function VendorOrderCard({ order, now }: { order: Order; now: number }) {
  const update = useUpdateOrderStatus()
  const [rejecting, setRejecting] = useState(false)

  return (
    <article>
      <OrderCard>
        <div className="flex items-start justify-between gap-3">
          <PickupTime {...pickupParts(order.scheduled_pickup_at)} />
          <OrderStatusBadge status={order.order_status} />
        </div>
        <p className="mt-1.5 flex justify-between gap-3">
          <span className="min-w-0 truncate font-semibold">{order.student_name}</span>
          <span className="shrink-0 text-sm tabular-nums leading-6 text-ink-soft">{order.order_number}</span>
        </p>
        <div className="rule" />
        <ul className="space-y-1 text-lg">
          {order.order_items.map((i) => (
            <li key={i.id} className="flex gap-3">
              <span className="w-7 shrink-0 text-right font-semibold tabular-nums">{i.quantity}</span>
              <span className="min-w-0 break-words">{i.item_name_snapshot}</span>
            </li>
          ))}
        </ul>
        {order.note && <p className="mt-3 break-words rounded-xl bg-primary-pale px-3 py-2 font-medium"><span className="sr-only">Note: </span>{order.note}</p>}
        <div className="rule" />
        <p className="flex justify-between">
          <span className="text-ink-soft">
            {order.payment_status === 'PAID' ? 'Paid' : actions[order.order_status] ? 'Collect payment at pickup' : 'Not paid'}
          </span>
          <span className="font-semibold tabular-nums">{formatPrice(order.total_amount)}</span>
        </p>
        {rejecting && actions[order.order_status]?.some((a) => a.status === 'REJECTED') ? (
          <div role="group" aria-label={`Reject order ${order.order_number}`} className="mt-5">
            <p className="mb-2 font-semibold">Why can’t you make it? The student sees this.</p>
            <div className="grid grid-cols-2 gap-2">
              {reasons.map(([reason, label], i) => (
                // The button that opened this is gone, so keyboard focus moves here
                <button key={reason} autoFocus={i === 0} className="btn-outline" disabled={update.isPending} onClick={() => update.mutate({ id: order.id, status: 'REJECTED', reason })}>{label}</button>
              ))}
            </div>
            <Button variant="ghost" className="mt-2 w-full" disabled={update.isPending} onClick={() => setRejecting(false)}>Keep this order</Button>
          </div>
        ) : actions[order.order_status] && (
          <div className="mt-5 flex gap-2">
            {actions[order.order_status]?.filter((a) => a.status !== 'UNCOLLECTED' || now >= Date.parse(order.scheduled_pickup_at!) + 15 * 60_000 /* as in the database */).map((a, i) => (
              <Button
                key={a.status}
                variant={i === 0 ? 'primary' : 'outline'}
                className={i === 0 ? 'flex-[2]' : 'flex-1 px-2'}
                disabled={update.isPending}
                onClick={() => {
                  if (a.status === 'REJECTED') return setRejecting(true)
                  const question = confirmText[a.status]?.(order.order_number)
                  if (!question || window.confirm(question)) {
                    update.mutate({ id: order.id, status: a.status })
                  }
                }}
              >
                {a.label}
              </Button>
            ))}
          </div>
        )}
        {update.error && <p role="alert" className="mt-3 text-red-700">{errorText(update.error)}</p>}
      </OrderCard>
    </article>
  )
}

// Outside the component, so sound stays on when the vendor visits the menu and comes back
let sharedAudio: AudioContext | null = null

/** Beeps when an order that was not there before arrives. Browsers only allow sound after a click, hence the button. */
function useNewOrderSound(orders: Order[] | undefined) {
  const [soundOn, setSoundOn] = useState(sharedAudio?.state === 'running')
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!orders) return
    const hasNew = seen.current && orders.some((o) => !seen.current!.has(o.id))
    seen.current = new Set([...(seen.current ?? []), ...orders.map((o) => o.id)])
    if (hasNew && sharedAudio) beep(sharedAudio)
  }, [orders])

  useEffect(() => {
    // A phone call or a locked screen stops the sound. Start it again, and never say it is on when it isn't
    const check = () => {
      if (document.visibilityState === 'visible') void sharedAudio?.resume().catch(() => {})
      setSoundOn(sharedAudio?.state === 'running')
    }
    document.addEventListener('visibilitychange', check)
    sharedAudio?.addEventListener('statechange', check)
    return () => {
      document.removeEventListener('visibilitychange', check)
      sharedAudio?.removeEventListener('statechange', check)
    }
  }, [soundOn])

  return {
    soundOn,
    turnOnSound: () => {
      sharedAudio ??= new AudioContext()
      void sharedAudio.resume().then(() => setSoundOn(true))
      beep(sharedAudio)
    },
  }
}

function beep(audio: AudioContext) {
  const tone = audio.createOscillator()
  tone.frequency.value = 880
  tone.connect(audio.destination)
  tone.start()
  tone.stop(audio.currentTime + 0.4)
}

function PauseButton({ outletId }: { outletId: string }) {
  const qc = useQueryClient()
  const { data: outlet } = useQuery({ queryKey: ['outlet', outletId], queryFn: () => getOutlet(outletId) })
  const pause = useMutation({
    mutationFn: setOutletPaused,
    onSettled: () => qc.invalidateQueries({ queryKey: ['outlet', outletId] }),
  })
  if (!outlet) return null

  return (
    <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
      <span role="status" className={outlet.is_paused ? 'font-semibold text-red-700' : 'font-semibold text-ready'}>
        {outlet.is_paused ? 'Paused. Students cannot place new orders' : 'Taking new orders'}
      </span>
      <Button variant={outlet.is_paused ? 'primary' : 'outline'} disabled={pause.isPending} onClick={() => pause.mutate(!outlet.is_paused)}>
        {outlet.is_paused ? 'Resume orders' : 'Pause new orders'}
      </Button>
      {pause.error && <span role="alert" className="w-full text-red-700">{errorText(pause.error)}</span>}
    </div>
  )
}

export function VendorOrders() {
  const outletId = useAuth().profile?.outlet_id
  const query = useOutletOrders(outletId)
  const { data, isLoading, isLoadingError, error, refetch } = query
  const { soundOn, turnOnSound } = useNewOrderSound(data?.active)

  if (!outletId) return <EmptyState title="No outlet assigned" hint="Ask the campus admin to assign you to an outlet." />
  if (isLoading) return <PageSkeleton />
  if (isLoadingError) return <ErrorState message={error.message} onRetry={() => refetch()} />

  const { active = [], finished = [] } = data ?? {}

  return (
    <>
      <PageHead title="Orders" />
      <div className="page">
      <StaleNotice query={query} />
      <div className="card mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <PauseButton outletId={outletId} />
        <div className="grid grid-cols-2 items-end gap-3">
          <Button onClick={turnOnSound} disabled={soundOn}>{soundOn ? 'Sound is on' : 'Turn on sound'}</Button>
          <NotifyButton label="Turn on alerts" />
        </div>
      </div>
      {active.length === 0
        ? <EmptyState title="No active orders" hint="New orders appear here on their own." />
        : (
          <div className="grid items-start gap-x-5 gap-y-8 lg:grid-cols-3">
            {columns.map(({ title, statuses }) => {
              const orders = active.filter((o) => statuses.includes(o.order_status))
              return (
                <section key={title} className={cn('space-y-3', orders.length === 0 && 'max-lg:hidden')}>
                  <h2 className="flex items-center gap-2 text-lg">
                    {title}
                    <span className="min-w-7 rounded-full bg-primary-pale px-2 py-1 text-center text-base leading-none text-primary-dark">{orders.length}</span>
                  </h2>
                  {orders.length === 0 && <p className="rounded-2xl border border-dashed border-ink/20 p-5 text-ink-soft">No orders here</p>}
                  {orders.map((o) => <VendorOrderCard key={o.id} order={o} now={query.dataUpdatedAt} />)}
                </section>
              )
            })}
          </div>
        )}
      {finished.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-2 text-lg">Recently finished</h2>
          <ul className="rows">
            {finished.map((o) => {
              const { time, period, day } = pickupParts(o.scheduled_pickup_at)
              return (
                <li key={o.id}>
                  <Link to={`/vendor/orders/${o.id}`} className="flex items-center justify-between gap-4 py-3 hover:underline">
                    <span className="min-w-0">
                      <span className="block font-semibold tabular-nums">{o.order_number}, {formatPrice(o.total_amount)}</span>
                      <span className="block text-ink-soft">{day}, {time} {period}</span>
                    </span>
                    <OrderStatusBadge status={o.order_status} />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      </div>
    </>
  )
}

/** Opened by scanning the student's pickup QR code. */
export function VendorOrderPage() {
  const { orderId } = useParams()
  const { data: order, dataUpdatedAt, isLoading, isLoadingError, refetch } = useOrder(orderId!)

  if (isLoading) return <PageSkeleton />

  return (
    <>
      <PageHead title={order ? `Order ${order.order_number}` : 'Order'} back={{ to: '/vendor', label: 'All orders' }} className="max-w-md" />
      <div className="page max-w-md">
      {isLoadingError && <ErrorState message="This order was not found at your outlet." onRetry={() => refetch()} />}
      {order && <VendorOrderCard order={order} now={dataUpdatedAt} />}
      </div>
    </>
  )
}
