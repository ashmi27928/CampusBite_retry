import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/contexts/AuthContext'
import { addMenuItem, getMenuItems, updateMenuItem } from '@/services/outlets'
import { formatPrice } from '@/lib/utils'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'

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
  if (isLoading) return <div className="max-w-4xl mx-auto px-4 py-8"><Skeleton className="h-64" /></div>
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
    <div className="max-w-4xl mx-auto px-4 py-8">
      <Link to="/vendor" className="block mb-6 text-sm text-brown-500 hover:text-orange-500">← Orders</Link>
      <h1 className="font-display text-2xl font-bold text-charcoal-900 mb-6">Menu</h1>

      <form onSubmit={handleAdd} className="card grid gap-4 sm:grid-cols-2 mb-8">
        <label className="text-sm font-medium text-brown-700">Item name
          <input name="name" required pattern=".*\S.*" className="input mt-1" />
        </label>
        <label className="text-sm font-medium text-brown-700">Category
          <input name="category" required pattern=".*\S.*" list="categories" className="input mt-1" />
          <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="text-sm font-medium text-brown-700">Price (₹)
          <input name="price" type="number" required min="1" step="0.01" className="input mt-1" />
        </label>
        <label className="text-sm font-medium text-brown-700">Preparation time (minutes)
          <input name="prep" type="number" required min="0" defaultValue="15" className="input mt-1" />
        </label>
        <label className="text-sm font-medium text-brown-700 sm:col-span-2">Description (optional)
          <input name="description" className="input mt-1" />
        </label>
        <button className="btn-primary sm:col-span-2 disabled:opacity-70" disabled={save.isPending}>Add item</button>
      </form>

      {message && <p role="alert" className="mb-4 text-sm text-red-600">{message}</p>}

      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="card flex items-center justify-between gap-3">
            <div>
              <p className="font-bold text-brown-900">{item.name}</p>
              <p className="text-sm text-brown-500">
                {item.menu_categories?.name ?? 'Other'} · {item.preparation_minutes} min
              </p>
            </div>
            <div className="flex items-center gap-4 text-sm">
              <button
                onClick={() => handlePrice(item.id, item.price)}
                aria-label={`Change price of ${item.name}`}
                className="font-medium text-orange-600 underline"
              >
                {formatPrice(item.price)}
              </button>
              <label className="flex items-center gap-2 text-brown-700">
                <input
                  type="checkbox"
                  className="accent-orange-500"
                  checked={!!item.is_available}
                  disabled={save.isPending}
                  onChange={(e) => {
                    const is_available = e.target.checked
                    save.mutate(() => updateMenuItem(item.id, { is_available }))
                  }}
                />
                Available
              </label>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
