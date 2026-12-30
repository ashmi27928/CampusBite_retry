import { expect, test } from 'vitest'
import { ordersCsv, toCook } from './csv'
import type { Order } from '@/types/database'

const order = (status: string, at: string, items: [number, string][]) => ({
  order_number: 'NM-1', order_status: status, scheduled_pickup_at: at, total_amount: 12050,
  order_items: items.map(([quantity, item_name_snapshot]) => ({ quantity, item_name_snapshot })),
}) as Order

test('dishes for the same time are added up, and finished orders are left out', () => {
  const one = '2026-12-30T07:45:00Z', two = '2026-12-30T08:00:00Z'
  expect(toCook([
    order('PLACED', one, [[2, 'Dosa'], [1, 'Tea']]), order('PREPARING', one, [[1, 'Dosa']]),
    order('ACCEPTED', two, [[1, 'Tea']]), order('READY', one, [[9, 'Dosa']]), order('REJECTED', two, [[9, 'Tea']]),
  ])).toEqual([{ at: one, dishes: [['Dosa', 3], ['Tea', 1]] }, { at: two, dishes: [['Tea', 1]] }])
})

test('the file has campus times, quotes text safely and cannot carry a formula', () => {
  const [, row, risky] = ordersCsv([order('UNCOLLECTED', '2026-12-30T07:45:00Z', [[1, '6" Sub, large']]), { ...order('PLACED', '2026-12-30T07:45:00Z', []), order_number: '=1+1' }]).split('\r\n')
  expect(row).toBe('"NM-1","2026-12-30 13:15","1 6"" Sub, large","120.5","Not collected"')
  expect(risky).toMatch(/^"'=1\+1"/)
})
