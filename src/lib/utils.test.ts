import { expect, test } from 'vitest'
import { isOpenNow } from './utils'

const at = (time: string) => new Date(`2026-01-10T${time}:00+05:30`)
const day = { is_active: true, is_paused: false, opening_time: '08:00:00', closing_time: '20:00:00' }
const night = { is_active: true, is_paused: false, opening_time: '18:00:00', closing_time: '02:00:00' }

test('isOpenNow follows campus time, including past midnight', () => {
  expect([at('07:59'), at('08:00'), at('19:59'), at('20:00')].map((t) => isOpenNow(day, t))).toEqual([false, true, true, false])
  expect([at('17:59'), at('23:30'), at('00:30'), at('02:00')].map((t) => isOpenNow(night, t))).toEqual([false, true, true, false])
  expect(isOpenNow({ ...day, is_active: false }, at('12:00'))).toBe(false)
  expect(isOpenNow({ ...day, is_paused: true }, at('12:00'))).toBe(false)
})
