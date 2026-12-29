import { afterEach, expect, test, vi } from 'vitest'
import { loadCart } from './CartContext'

afterEach(() => vi.unstubAllGlobals())

const load = (saved: string | null) => {
  vi.stubGlobal('window', {})
  vi.stubGlobal('localStorage', { getItem: () => saved })
  return loadCart()
}

test('a damaged saved cart is treated as empty', () => {
  const empty = { outlet_id: null, outlet_name: null, items: [] }
  for (const saved of [null, 'not json', 'null', '{}', '{"items":"x"}']) expect(load(saved)).toEqual(empty)
  const cart = { outlet_id: 'a', outlet_name: 'A', items: [{ menu_item_id: 'b', quantity: 1 }] }
  expect(load(JSON.stringify(cart))).toEqual(cart)
})
