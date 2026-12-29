import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/contexts/AuthContext'
import { addMenuItem, getMenuItems, updateMenuItem } from '@/services/outlets'
import { formatPrice } from '@/lib/utils'
import { BackLink } from '@/components/ui/BackLink'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'

export function VendorMenu() {
  const outletId = useAuth().profile?.outlet_id
  const qc = useQueryClient()
  const [message, setMessage] = useState('')

  const { data: items = [], isLoading, isLoadingError, error, refetch } = useQuery({
    queryKey: ['menu-items', outletId, 'all'],
    queryFn: () => getMenuItems(outletId!, true),
    enabled: !!outletId,
  })
  const save = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onMutate: () => setMessage(''),
    onError: (e) => setMessage(e.message),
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
    <div className="page max-w-3xl">
      <BackLink to="/vendor">Back to orders</BackLink>
      <h1 className="mb-6 text-4xl">Menu</h1>

      <details className="card mb-6" open={items.length === 0}>
        <summary className="cursor-pointer py-1 text-lg font-medium">Add an item</summary>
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
        <label className="font-medium sm:col-span-2">Description (optional)
          <input name="description" className="input mt-1 font-normal" />
        </label>
        <button className="btn-primary sm:col-span-2" disabled={save.isPending}>Add item</button>
        </form>
      </details>

      {message && <p role="alert" className="mb-4 text-red-700">{message}</p>}

      <ul className="divide-y divide-ink/10 rounded-xl bg-white px-4">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0">
              <p className="break-words text-lg font-medium leading-snug">{item.name}</p>
              <p className="text-ink-muted">
                {item.menu_categories?.name ?? 'Other'}, {item.preparation_minutes} min
              </p>
              <button
                onClick={() => handlePrice(item.id, item.price)}
                aria-label={`Change price of ${item.name}, now ${formatPrice(item.price)}`}
                className="-ml-1 min-h-11 px-1 font-medium tabular-nums underline underline-offset-4"
              >
                {formatPrice(item.price)}
              </button>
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
  )
}
