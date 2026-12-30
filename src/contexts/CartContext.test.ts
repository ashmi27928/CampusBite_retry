import { afterEach, expect, test, vi } from 'vitest'
import { loadCart } from './CartContext'

afterEach(() => vi.unstubAllGlobals())

const load = (saved: string | null) => {
  vi.stubGlobal('window', {})
  vi.stubGlobal('localStorage', { getItem: () => saved })
  return loadCart()
}

test('a damaged saved cart is treated as empty', () => {
  const empty = { request_id: expect.any(String), outlet_id: null, outlet_name: null, items: [], note: '' }
  for (const saved of [null, 'not json', 'null', '{}', '{"items":"x"}']) expect(load(saved)).toEqual(empty)
  const cart = { request_id: 'kept', outlet_id: 'a', outlet_name: 'A', items: [{ menu_item_id: 'b', quantity: 1 }], note: 'less spicy' }
  expect(load(JSON.stringify(cart))).toEqual(cart)
  expect(load(JSON.stringify({ ...cart, request_id: undefined })).request_id).toMatch(/-/)
})
