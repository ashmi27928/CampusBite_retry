import type { Order } from '@/types/database'
import { CAMPUS_TIME_ZONE, dishNames } from '@/lib/utils'

/** One cell. A leading = + - or @ would run as a formula in Excel, so it gets a quote in front. */
const cell = (value: string | number | null) => {
  const text = String(value ?? '')
  return `"${(typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`
}

/** Orders as a spreadsheet file, one row each. */
export function ordersCsv(orders: Order[]) {
  const rows = orders.map((o) => [
    o.order_number,
    // "2026-12-30 13:15", which spreadsheets read as a date
    new Date(o.scheduled_pickup_at!).toLocaleString('sv-SE', { timeZone: CAMPUS_TIME_ZONE }).slice(0, 16),
    dishNames(o),
    o.total_amount / 100,
    o.order_status === 'UNCOLLECTED' ? 'Not collected' : o.order_status[0] + o.order_status.slice(1).toLowerCase(),
  ])
  // The mark at the start makes Excel read ₹ and é correctly
  return '\uFEFF' + [['Order', 'Pickup', 'Items', 'Total (₹)', 'Status'], ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}

/** What to cook: each open pickup time with its dishes, added up. */
export function toCook(orders: Order[]) {
  const times = new Map<string, Map<string, number>>()
  for (const order of orders) {
    if (!['PLACED', 'ACCEPTED', 'PREPARING'].includes(order.order_status)) continue
    const dishes = times.get(order.scheduled_pickup_at!) ?? new Map<string, number>()
    for (const item of order.order_items) dishes.set(item.item_name_snapshot, (dishes.get(item.item_name_snapshot) ?? 0) + item.quantity)
    times.set(order.scheduled_pickup_at!, dishes)
  }
  return [...times].map(([at, dishes]) => ({ at, dishes: [...dishes] }))
}
