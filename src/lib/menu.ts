/** Whether every word of a search is in the item's name or its section. "momos" also finds "Momo". */
export function matchesSearch(item: { name: string; menu_categories: { name: string } | null }, search: string) {
  const text = `${item.name} ${item.menu_categories?.name ?? ''}`.toLowerCase()
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word.endsWith('ies') ? word : word.replace(/s$/, '')))
}

/**
 * Joins items that differ only in a last "(…)", such as "Margherita Pizza (Medium)", into one dish with options,
 * cheapest first. Keeps the menu's order.
 */
export function groupOptions<T extends { name: string; price: number }>(items: T[]) {
  const split = items.map((item) => {
    const [, name, label] = item.name.match(/^(.+\S)\s*\(([^()]+)\)$/) ?? []
    return { name, label, item }
  })
  const dishes = new Map<string, { name: string; options: { label: string; item: T }[] }>()
  for (const { name, label, item } of split) {
    const joined = name && split.filter((s) => s.name === name).length > 1
    const key = joined ? name : item.name
    const dish = dishes.get(key) ?? { name: key, options: [] }
    dish.options.push({ label: joined ? label : '', item })
    dishes.set(key, dish)
  }
  for (const dish of dishes.values()) dish.options.sort((a, b) => a.item.price - b.item.price)
  return [...dishes.values()]
}
