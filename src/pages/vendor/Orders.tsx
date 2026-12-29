import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/contexts/AuthContext'
import { useOrder, useOutletOrders, useUpdateOrderStatus } from '@/hooks/useOrders'
import { getOutlet, setOutletPaused } from '@/services/outlets'
import { formatDateTime, formatPrice } from '@/lib/utils'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import type { Order } from '@/types/database'

type Status = Order['order_status']

// Mirrors the transitions allowed by update_order_status in the database
const actions: Partial<Record<Status, { status: Status; label: string }[]>> = {
  PLACED: [{ status: 'ACCEPTED', label: 'Accept' }, { status: 'REJECTED', label: 'Reject' }],
  ACCEPTED: [{ status: 'PREPARING', label: 'Start preparing' }, { status: 'REJECTED', label: "Can't make it" }],
  PREPARING: [{ status: 'READY', label: 'Mark ready' }, { status: 'REJECTED', label: "Can't make it" }],
  READY: [{ status: 'COLLECTED', label: 'Mark collected' }, { status: 'UNCOLLECTED', label: 'Not collected' }],
}

function VendorOrderCard({ order }: { order: Order }) {
  const update = useUpdateOrderStatus()

  return (
    <article className="card">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="font-bold text-brown-900">{order.order_number}</h2>
          <p className="text-sm text-brown-500">Pickup {formatDateTime(order.scheduled_pickup_at)}</p>
        </div>
        <OrderStatusBadge status={order.order_status} />
      </div>
      <ul className="mb-3 space-y-1 text-sm text-brown-900">
        {order.order_items.map((i) => (
          <li key={i.id}><b>{i.quantity}×</b> {i.item_name_snapshot}</li>
        ))}
      </ul>
      <p className="mb-3 text-sm text-brown-600">
        {formatPrice(order.total_amount)}
        {order.payment_status === 'PAID' ? ' · Paid' : actions[order.order_status] && ' · Collect payment at pickup'}
      </p>
      <div className="flex gap-2">
        {actions[order.order_status]?.map((a, i) => (
          <Button
            key={a.status}
            size="sm"
            variant={i === 0 ? 'primary' : 'outline'}
            disabled={update.isPending}
            onClick={() => {
              if (i === 0 || window.confirm(`${a.label}: ${order.order_number}?`)) {
                update.mutate({ id: order.id, status: a.status })
              }
            }}
          >
            {a.label}
          </Button>
        ))}
      </div>
      {update.error && <p role="alert" className="mt-3 text-sm text-red-600">{update.error.message}</p>}
    </article>
  )
}

// Outside the component, so sound stays on when the vendor visits the menu and comes back
let sharedAudio: AudioContext | null = null

/** Beeps when an order that was not there before arrives. Browsers only allow sound after a click, hence the button. */
function useNewOrderSound(orders: Order[] | undefined) {
  const [audio, setAudio] = useState(sharedAudio)
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!orders) return
    const hasNew = seen.current && orders.some((o) => !seen.current!.has(o.id))
    seen.current = new Set([...(seen.current ?? []), ...orders.map((o) => o.id)])
    if (hasNew && audio) beep(audio)
  }, [orders, audio])

  return {
    soundOn: !!audio,
    turnOnSound: () => {
      sharedAudio = new AudioContext()
      beep(sharedAudio)
      setAudio(sharedAudio)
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
    <div className="mb-6 flex flex-wrap items-center gap-3 text-sm text-brown-700">
      <Button size="sm" variant="outline" disabled={pause.isPending} onClick={() => pause.mutate(!outlet.is_paused)}>
        {outlet.is_paused ? 'Resume orders' : 'Pause new orders'}
      </Button>
      <span role="status">{outlet.is_paused ? 'Paused: students cannot place new orders.' : 'Taking new orders.'}</span>
      {pause.error && <span role="alert" className="text-red-600">{pause.error.message}</span>}
    </div>
  )
}

export function VendorOrders() {
  const outletId = useAuth().profile?.outlet_id
  const { data, isLoading, isLoadingError, error, refetch } = useOutletOrders(outletId)
  const { soundOn, turnOnSound } = useNewOrderSound(data?.active)

  if (!outletId) return <EmptyState title="No outlet assigned" hint="Ask the campus admin to assign you to an outlet." />
  if (isLoading) return <div className="max-w-5xl mx-auto px-4 py-8"><Skeleton className="h-64" /></div>
  if (isLoadingError) return <ErrorState message={error.message} onRetry={() => refetch()} />

  const { active = [], finished = [] } = data ?? {}

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-charcoal-900">Outlet orders</h1>
        <div className="flex gap-2">
          <Button size="sm" onClick={turnOnSound} disabled={soundOn}>{soundOn ? 'Sound is on' : 'Turn on sound'}</Button>
          <Button asChild size="sm" variant="outline"><Link to="/vendor/menu">Manage menu</Link></Button>
        </div>
      </div>
      <PauseButton outletId={outletId} />
      {active.length === 0
        ? <EmptyState title="No active orders" hint="New orders appear here on their own." />
        : <div className="grid gap-4 md:grid-cols-2">{active.map((o) => <VendorOrderCard key={o.id} order={o} />)}</div>}
      {finished.length > 0 && (
        <>
          <h2 className="font-display text-lg font-bold text-charcoal-900 mt-10 mb-4">Recently finished</h2>
          <div className="grid gap-4 md:grid-cols-2">{finished.map((o) => <VendorOrderCard key={o.id} order={o} />)}</div>
        </>
      )}
    </div>
  )
}

/** Opened by scanning the student's pickup QR code. */
export function VendorOrderPage() {
  const { orderId } = useParams()
  const { data: order, isLoading, isLoadingError, refetch } = useOrder(orderId!)

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <Link to="/vendor" className="block mb-6 text-sm text-brown-500 hover:text-orange-500">← All orders</Link>
      {isLoading && <Skeleton className="h-48" />}
      {isLoadingError && <ErrorState message="This order was not found at your outlet." onRetry={() => refetch()} />}
      {order && <VendorOrderCard order={order} />}
    </div>
  )
}
