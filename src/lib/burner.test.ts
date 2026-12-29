import { expect, test } from 'vitest'
import { flamesForStatus, flamesForTime } from './burner'

test('one flame per minute, a full ring on the hour, none without a time', () => {
  expect(['1:15', '12:05', '10:00', '--'].map(flamesForTime)).toEqual([15, 5, 60, 0])
})

test('an order lights more of the ring at each step, then the gas goes off', () => {
  expect((['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'COLLECTED', 'REJECTED'] as const).map(flamesForStatus)).toEqual([15, 30, 45, 60, 0, 0])
})
