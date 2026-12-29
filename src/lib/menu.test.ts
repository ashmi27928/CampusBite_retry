import { expect, test } from 'vitest'
import { groupOptions, matchesSearch } from './menu'

test('sizes become one dish, cheapest first, and lone brackets stay in the name', () => {
  const dishes = groupOptions([
    { name: 'Pani Poori (6)', price: 35 },
    { name: 'Margherita Pizza (Large)', price: 399 },
    { name: 'Garlic Bread', price: 99 },
    { name: 'Margherita Pizza (Regular)', price: 149 },
  ])
  expect(dishes.map((d) => [d.name, d.options.map((o) => `${o.label} ${o.item.price}`)])).toEqual([
    ['Pani Poori (6)', [' 35']],
    ['Margherita Pizza', ['Regular 149', 'Large 399']],
    ['Garlic Bread', [' 99']],
  ])
})

test('items with the same name twice stay separate choices', () => {
  expect(groupOptions([{ name: 'Tea', price: 10 }, { name: 'Tea', price: 15 }])[0].options).toHaveLength(2)
})

test('search looks at names and sections, any case, singular or plural', () => {
  const item = (name: string, section: string) => ({ name, menu_categories: { name: section } })
  expect(matchesSearch(item('Corn Special (Regular)', 'American Veg Pizza'), 'PIZZA')).toBe(true)
  expect(matchesSearch(item('Chicken Momo', 'Starters'), 'momos')).toBe(true)
  expect(matchesSearch(item('Peri Peri Fries', 'French Fries'), 'fries')).toBe(true)
  expect(matchesSearch(item('Veg Fried Maggi', 'Fried Maggi'), 'fries')).toBe(false)
  expect(matchesSearch(item('Mango Shake', 'Shakes'), 'mango juice')).toBe(false)
  expect(matchesSearch(item('Mango Shake', 'Shakes'), '')).toBe(true)
})
