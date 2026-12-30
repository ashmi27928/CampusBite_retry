import { afterEach, expect, test, vi } from 'vitest'
import { errorText, formatPrice, isOpenNow, pickupParts } from './utils'

const at = (time: string) => new Date(`2026-01-10T${time}:00+05:30`)
const day = { is_active: true, is_paused: false, opening_time: '08:00:00', closing_time: '20:00:00' }
const night = { is_active: true, is_paused: false, opening_time: '18:00:00', closing_time: '02:00:00' }

test('isOpenNow follows campus time, including past midnight', () => {
  expect([at('07:59'), at('08:00'), at('19:59'), at('20:00')].map((t) => isOpenNow(day, t))).toEqual([false, true, true, false])
  expect([at('17:59'), at('23:30'), at('00:30'), at('02:00')].map((t) => isOpenNow(night, t))).toEqual([false, true, true, false])
  // 30 December 2026 is a Wednesday. A night that began on an open day runs on past midnight
  const wednesday = (outlet: typeof day, time: string) => isOpenNow({ ...outlet, closed_weekdays: [3] }, new Date(`2026-12-30T${time}:00+05:30`))
  expect([wednesday(day, '12:00'), wednesday(night, '00:30'), wednesday(night, '18:30')]).toEqual([false, true, false])
  expect(isOpenNow({ ...day, closed_dates: ['2026-12-30'] }, new Date('2026-12-30T12:00:00+05:30'))).toBe(false)
  expect(isOpenNow({ ...day, is_active: false }, at('12:00'))).toBe(false)
  expect(isOpenNow({ ...day, is_paused: true }, at('12:00'))).toBe(false)
})

afterEach(() => vi.useRealTimers())

test('pickupParts names the campus day, not the UTC day', () => {
  vi.useFakeTimers({ now: new Date('2026-01-10T23:30:00+05:30') })
  expect(pickupParts('2026-01-10T18:15:00Z')).toEqual({ time: '11:45', period: 'pm', day: 'Today' })
  expect(pickupParts('2026-01-10T18:45:00Z')).toEqual({ time: '12:15', period: 'am', day: 'Tomorrow' })
  expect(pickupParts('2026-01-15T07:45:00Z')).toEqual({ time: '1:15', period: 'pm', day: 'Thu 15 Jan' })
})

test('formatPrice shows paise only when there are some', () => {
  expect([formatPrice(6000), formatPrice(6050)]).toEqual(['₹60', '₹60.50'])
})

test('errorText explains lost connections and keeps real messages', () => {
  for (const message of ['TypeError: Failed to fetch', 'TypeError: Load failed', 'NetworkError when attempting to fetch resource.']) {
    expect(errorText({ message })).toMatch(/^No connection/)
  }
  expect(errorText({ message: 'This time is full' })).toBe('This time is full')
})
