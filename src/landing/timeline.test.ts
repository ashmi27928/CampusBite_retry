import { expect, it } from 'vitest'
import { clockMinutes, nomuCells, stepAt, wordsOpacity } from './timeline'

it('holds each step, then moves to the next', () => {
  expect(stepAt(2.2, 6)).toEqual({ from: 2, to: 3, mix: 0 })
  expect(stepAt(2.999, 6).mix).toBeCloseTo(1, 3)
  expect(stepAt(9, 6)).toMatchObject({ from: 5, to: 5 })
  expect(stepAt(-1, 6)).toEqual({ from: 0, to: 1, mix: 0 })
})

it('spells NOMU with the same bags on wide and narrow screens', () => {
  const wide = nomuCells(false)
  const narrow = nomuCells(true)
  expect(narrow.cells).toHaveLength(wide.cells.length)
  expect(new Set(narrow.cells.map((c) => `${c.x},${c.z}`)).size).toBe(narrow.cells.length)
  expect(narrow.width).toBeLessThan(wide.width / 1.8)
})

it('shows one set of words at a time and keeps the last one', () => {
  expect([0, 1, 2].map((i) => wordsOpacity(0, i, 6))).toEqual([1, 0, 0])
  expect([0, 1, 2].map((i) => wordsOpacity(1.2, i, 6))).toEqual([0, 1, 0])
  expect(wordsOpacity(5.9, 5, 6)).toBe(1)
})

it('stops the clock at 12:45', () => {
  expect(clockMinutes(0)).toBe(660)
  expect(clockMinutes(5)).toBe(765)
})
