import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addOutlet, assignVendor, getOutlets, setOutletActive } from '@/services/outlets'
import { formatTime } from '@/lib/utils'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'

export function AdminOutlets() {
  const qc = useQueryClient()
  const [message, setMessage] = useState('')

  const { data: outlets = [], isLoading, error, refetch } = useQuery({
    queryKey: ['outlets', 'all'],
    queryFn: () => getOutlets(true),
  })
  const save = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onMutate: () => setMessage(''),
    onError: (e) => setMessage(e.message),
    onSuccess: () => {
      setMessage('Saved')
      return qc.invalidateQueries({ queryKey: ['outlets'] })
    },
  })

  if (isLoading) return <div className="max-w-4xl mx-auto px-4 py-8"><Skeleton className="h-64" /></div>
  if (error) return <ErrorState message={error.message} onRetry={() => refetch()} />

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    save.mutate(
      () => addOutlet({
        name: String(f.get('name')).trim(),
        location: String(f.get('location')).trim() || null,
        description: String(f.get('description')).trim() || null,
        opening_time: String(f.get('opening')),
        closing_time: String(f.get('closing')),
      }),
      { onSuccess: () => form.reset() }
    )
  }

  function handleAssign(e: React.FormEvent<HTMLFormElement>, outletId: string) {
    e.preventDefault()
    const form = e.currentTarget
    const email = String(new FormData(form).get('email')).trim().toLowerCase()
    save.mutate(() => assignVendor(email, outletId), { onSuccess: () => form.reset() })
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="font-display text-2xl font-bold text-charcoal-900 mb-6">Manage outlets</h1>

      <form onSubmit={handleAdd} className="card grid gap-4 sm:grid-cols-2 mb-8">
        <label className="text-sm font-medium text-brown-700">Outlet name
          <input name="name" required pattern=".*\S.*" className="input mt-1" />
        </label>
        <label className="text-sm font-medium text-brown-700">Location
          <input name="location" className="input mt-1" />
        </label>
        <label className="text-sm font-medium text-brown-700">Opens
          <input name="opening" type="time" required className="input mt-1" />
        </label>
        <label className="text-sm font-medium text-brown-700">Closes (may be after midnight)
          <input name="closing" type="time" required className="input mt-1" />
        </label>
        <label className="text-sm font-medium text-brown-700 sm:col-span-2">Description
          <input name="description" className="input mt-1" />
        </label>
        <button className="btn-primary sm:col-span-2 disabled:opacity-70" disabled={save.isPending}>Add outlet</button>
      </form>

      {message && <p role="status" className="mb-4 text-sm text-brown-700">{message}</p>}

      <ul className="space-y-3">
        {outlets.map((o) => (
          <li key={o.id} className="card space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-brown-900">{o.name}</p>
                <p className="text-sm text-brown-500">
                  {o.location ?? 'No location'} · {formatTime(o.opening_time)} – {formatTime(o.closing_time)}
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm text-brown-700">
                <input
                  type="checkbox"
                  className="accent-orange-500"
                  checked={o.is_active}
                  disabled={save.isPending}
                  onChange={(e) => {
                    const active = e.target.checked
                    save.mutate(() => setOutletActive(o.id, active))
                  }}
                />
                Accepting orders
              </label>
            </div>
            <form onSubmit={(e) => handleAssign(e, o.id)} className="flex gap-2">
              <input
                name="email"
                type="email"
                required
                aria-label={`Vendor email for ${o.name}`}
                placeholder="Email of a registered user"
                className="input text-sm"
              />
              <button className="btn-outline whitespace-nowrap text-sm" disabled={save.isPending}>Make vendor</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  )
}
