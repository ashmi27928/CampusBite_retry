import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/contexts/AuthContext'
import { addMenuItem, deleteMenuItem, getMenuItems, updateMenuItem } from '@/services/outlets'
import { matchesSearch } from '@/lib/menu'
import { errorText, formatPrice } from '@/lib/utils'
import type { MenuItem } from '@/types/database'
import { dietLabels } from '@/components/DietMark'
import { PageHead } from '@/components/PageHead'
import { SearchField } from '@/components/SearchField'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'

const dietOptions = Object.entries(dietLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)

export function VendorMenu() {
  const outletId = useAuth().profile?.outlet_id
  const qc = useQueryClient()
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')

  const { data: items = [], isLoading, isLoadingError, error, refetch } = useQuery({
    queryKey: ['menu-items', outletId],
    queryFn: () => getMenuItems(outletId!),
    enabled: !!outletId,
  })
  const save = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onMutate: () => setMessage(''),
    onError: (e) => setMessage(errorText(e)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['menu-items', outletId] }),
  })

  if (!outletId) return <EmptyState title="No outlet assigned" hint="Ask the campus admin to assign you to an outlet." />
  if (isLoading) return <PageSkeleton />
  if (isLoadingError) return <ErrorState message={error.message} onRetry={() => refetch()} />

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    save.mutate(
      () => addMenuItem(outletId!, String(f.get('category')).trim(), {
        name: String(f.get('name')).trim(),
        description: String(f.get('description')).trim() || null,
        price: Math.round(Number(f.get('price')) * 100),
        preparation_minutes: Number(f.get('prep')),
        diet: f.get('diet') as MenuItem['diet'],
      }),
      { onSuccess: () => form.reset() }
    )
  }

  function handlePrice(id: string, current: number) {
    const input = window.prompt('New price in ₹', String(current / 100))
    if (input === null) return
    const price = Math.round(Number(input) * 100)
    if (!input.trim() || !(price > 0)) return setMessage('Enter a price above zero')
    save.mutate(() => updateMenuItem(id, { price }))
  }

  const categories = [...new Set(items.map((i) => i.menu_categories?.name).filter(Boolean))]

  return (
    <>
      <PageHead title="Menu" back={{ to: '/vendor', label: 'Back to orders' }} tone="plum" className="max-w-3xl" />
      <div className="page max-w-3xl">

      <details className="card mb-6" open={items.length === 0}>
        <summary className="cursor-pointer py-1 text-lg font-semibold">Add an item</summary>
        <form onSubmit={handleAdd} autoComplete="off" className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="font-medium">Item name
          <input name="name" required pattern=".*\S.*" className="input mt-1 font-normal" />
        </label>
        <label className="font-medium">Category
          <input name="category" required pattern=".*\S.*" list="categories" className="input mt-1 font-normal" />
          <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="font-medium">Price (₹)
          <input name="price" type="number" inputMode="decimal" required min="1" step="0.01" className="input mt-1 font-normal" />
        </label>
        <label className="font-medium">Preparation time (minutes)
          <input name="prep" type="number" required min="0" defaultValue="15" className="input mt-1 font-normal" />
        </label>
        <label className="font-medium">Food type
          <select name="diet" required defaultValue="" className="input mt-1 font-normal">
            <option value="" disabled>Choose one</option>
            {dietOptions}
          </select>
        </label>
        <label className="font-medium">Description (optional)
          <input name="description" className="input mt-1 font-normal" />
        </label>
        <button className="btn-primary sm:col-span-2" disabled={save.isPending}>Add item</button>
        </form>
      </details>

      {message && <p role="alert" className="card sticky top-20 z-20 mb-4 text-red-700">{message}</p>}

      {items.length > 8 && <SearchField label="Search your menu" className="mb-4" value={search} onChange={(e) => setSearch(e.target.value)} />}

      <ul className="rows empty:hidden">
        {items.filter((item) => matchesSearch(item, search.trim())).map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0">
              <p className="break-words text-lg font-semibold leading-snug">{item.name}</p>
              <p className="text-ink-soft">
                {item.menu_categories?.name ?? 'Other'}, {item.preparation_minutes} min
              </p>
              <div className="flex flex-wrap items-center gap-x-4">
                <button
                  onClick={() => handlePrice(item.id, item.price)}
                  aria-label={`Change price of ${item.name}, now ${formatPrice(item.price)}`}
                  className="-ml-1 min-h-11 px-1 font-medium tabular-nums underline underline-offset-4"
                >
                  {formatPrice(item.price)}
                </button>
                <select
                  aria-label={`Food type of ${item.name}`}
                  className="min-h-11 rounded-lg bg-white text-base"
                  value={item.diet ?? ''}
                  disabled={save.isPending}
                  onChange={(e) => {
                    const diet = e.target.value as MenuItem['diet']
                    save.mutate(() => updateMenuItem(item.id, { diet }))
                  }}
                >
                  <option value="" disabled>Food type?</option>
                  {dietOptions}
                </select>
                <button
                  className="min-h-11 text-ink-soft underline underline-offset-4"
                  aria-label={`Delete ${item.name}`}
                  disabled={save.isPending}
                  onClick={() => {
                    if (window.confirm(`Delete ${item.name} from the menu? If it’s only sold out, use the switch instead.`)) save.mutate(() => deleteMenuItem(item.id))
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
            <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-3">
              {item.is_available ? 'Available' : 'Sold out'}
              <input
                type="checkbox"
                role="switch"
                aria-label={`${item.name} available`}
                className="switch"
                checked={!!item.is_available}
                disabled={save.isPending}
                onChange={(e) => {
                  const is_available = e.target.checked
                  save.mutate(() => updateMenuItem(item.id, { is_available }))
                }}
              />
            </label>
          </li>
        ))}
      </ul>
      </div>
    </>
  )
}
