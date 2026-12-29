import type { Order } from '@/types/database'

/** Flames to light for a clock time such as "1:15": one per minute, and the whole ring on the hour. */
export function flamesForTime(time: string) {
  const minutes = Number(time.split(':')[1])
  return Number.isNaN(minutes) ? 0 : minutes || 60
}

/** Flames to light for an order. The gas is off once the food is collected or the order has ended. */
export function flamesForStatus(status: Order['order_status']) {
  return { PLACED: 15, ACCEPTED: 30, PREPARING: 45, READY: 60 }[status as string] ?? 0
}
