/** 0 before a, 1 after b, eased in between. */
export function seg(t: number, a: number, b: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

/** Each step of the story holds still for its first third, then moves to the next one. */
export const HOLD = 1 / 3
export function stepAt(t: number, steps: number) {
  const from = Math.min(steps - 1, Math.max(0, Math.floor(t)))
  return { from, to: Math.min(steps - 1, from + 1), mix: seg(t - from, HOLD, 1) }
}

const letters = [
  ['10001', '11001', '11001', '10101', '10011', '10011', '10001'],
  ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
]
const CELL_X = 1.2
const CELL_Z = 1.5

/** Where each bag stands to spell NOMU, centred on 0,0. Narrow screens get NO above MU. */
export function nomuCells(stacked: boolean) {
  const cells = letters.flatMap((rows, l) => {
    const left = (stacked ? l % 2 : l) * 6 * CELL_X
    const top = stacked && l > 1 ? 8 * CELL_Z : 0
    return rows.flatMap((row, r) => [...row].flatMap((c, i) => (c === '1' ? [{ x: left + i * CELL_X, z: top + r * CELL_Z }] : [])))
  })
  const width = Math.max(...cells.map((c) => c.x))
  const depth = Math.max(...cells.map((c) => c.z))
  return { cells: cells.map((c) => ({ x: c.x - width / 2, z: c.z - depth / 2 })), width: width + CELL_X, depth: depth + CELL_Z }
}

/** The words of a step are gone while the picture behind them changes. */
export function wordsOpacity(t: number, step: number, steps: number) {
  return seg(t, step - 0.16, step - 0.03) * (step === steps - 1 ? 1 : 1 - seg(t, step + 0.36, step + 0.52))
}

/** The clock on the plate runs from 11:00 to the pickup time, 12:45. */
export function clockMinutes(t: number) {
  return 11 * 60 + Math.round(105 * seg(t, 2.55, 3.1))
}
