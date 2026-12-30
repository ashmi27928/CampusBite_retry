import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addOutlet, assignVendor, cancelInvite, getOutlets, getVendors, removeVendor, updateOutlet } from '@/services/outlets'
import { errorText, formatTime } from '@/lib/utils'
import { PageHead } from '@/components/PageHead'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'

export function AdminOutlets() {
  const qc = useQueryClient()
  const [message, setMessage] = useState('')

  const { data: outlets = [], isLoading, isLoadingError, error, refetch } = useQuery({
    queryKey: ['outlets', 'all'],
    queryFn: () => getOutlets(true),
  })
  const { data: staff, error: staffError } = useQuery({ queryKey: ['outlets', 'vendors'], queryFn: getVendors })
  const save = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onMutate: () => setMessage(''),
    onError: (e) => setMessage(errorText(e)),
    onSuccess: () => {
      setMessage('Saved')
      return qc.invalidateQueries({ queryKey: ['outlets'] })
    },
  })

  if (isLoading) return <PageSkeleton />
  if (isLoadingError) return <ErrorState message={error.message} onRetry={() => refetch()} />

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

  function handleHours(e: React.FormEvent<HTMLFormElement>, outletId: string) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    save.mutate(() => updateOutlet(outletId, {
      opening_time: String(f.get('opening')),
      closing_time: String(f.get('closing')),
      max_orders_per_slot: Number(f.get('capacity')),
      fssai_licence: String(f.get('fssai')).trim() || null,
    }))
  }

  return (
    <>
      <PageHead title="Outlets" className="max-w-3xl" />
      <div className="page max-w-3xl">

      <details className="card mb-6" open={outlets.length === 0}>
        <summary className="cursor-pointer py-1 font-semibold">Add an outlet</summary>
        <form onSubmit={handleAdd} autoComplete="off" className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="font-medium">Outlet name
          <input name="name" required pattern=".*\S.*" className="input mt-1 font-normal" />
        </label>
        <label className="font-medium">Location
          <input name="location" className="input mt-1 font-normal" />
        </label>
        <label className="font-medium">Opens
          <input name="opening" type="time" required className="input mt-1 font-normal" />
        </label>
        <label className="font-medium">Closes (may be after midnight)
          <input name="closing" type="time" required className="input mt-1 font-normal" />
        </label>
        <label className="font-medium sm:col-span-2">Description
          <input name="description" className="input mt-1 font-normal" />
        </label>
        <button className="btn-primary sm:col-span-2" disabled={save.isPending}>Add outlet</button>
        </form>
      </details>

      {message && <p role="status" className="card sticky top-3 md:top-20 z-20 mb-4 font-medium">{message}</p>}

      <ul className="space-y-4">
        {outlets.map((o) => (
          <li key={o.id} className="card space-y-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl">{o.name}</h2>
                <p className="text-ink-soft">
                  {o.location ?? 'No location'}, {formatTime(o.opening_time)} to {formatTime(o.closing_time)}
                </p>
              </div>
              <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-3">
                Accepting orders
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={`${o.name} accepting orders`}
                  className="switch"
                  checked={o.is_active}
                  disabled={save.isPending}
                  onChange={(e) => {
                    const active = e.target.checked
                    save.mutate(() => updateOutlet(o.id, { is_active: active }))
                  }}
                />
              </label>
            </div>
            <form onSubmit={(e) => handleHours(e, o.id)} className="grid grid-cols-2 items-end gap-3 max-[359px]:grid-cols-1">
              <label>Opens
                <input name="opening" type="time" required defaultValue={o.opening_time?.slice(0, 5)} className="input mt-1 font-normal" />
              </label>
              <label>Closes
                <input name="closing" type="time" required defaultValue={o.closing_time?.slice(0, 5)} className="input mt-1 font-normal" />
              </label>
              <label>Orders per slot
                <input name="capacity" type="number" min="1" required defaultValue={o.max_orders_per_slot ?? 20} className="input mt-1 font-normal" />
              </label>
              <label>FSSAI licence
                <input name="fssai" inputMode="numeric" pattern="\s*[0-9]{14}\s*" title="14 digits" placeholder="14 digits" defaultValue={o.fssai_licence ?? ''} className="input mt-1 font-normal" />
              </label>
              <button className="btn-outline col-span-full" disabled={save.isPending}>Save changes</button>
            </form>
            <ul>
              {staff?.vendors.filter((v) => v.outlet_id === o.id).map((v) => (
                <li key={v.id}>
                  {v.email}{' '}
                  <button
                    className="ml-2 min-h-11 px-1 text-red-700 underline underline-offset-4"
                    aria-label={`Remove ${v.email}`}
                    disabled={save.isPending}
                    onClick={() => {
                      if (window.confirm(`Remove ${v.email} from ${o.name}?`)) save.mutate(() => removeVendor(v.id))
                    }}
                  >
                    Remove
                  </button>
                </li>
              ))}
              {staff?.invites.filter((i) => i.outlet_id === o.id).map((i) => (
                <li key={i.email}>
                  {i.email} (invited, not signed in yet){' '}
                  <button
                    className="ml-2 min-h-11 px-1 text-red-700 underline underline-offset-4"
                    aria-label={`Cancel invite for ${i.email}`}
                    disabled={save.isPending}
                    onClick={() => save.mutate(() => cancelInvite(i.email))}
                  >
                    Cancel invite
                  </button>
                </li>
              ))}
              {staffError && <li role="alert" className="text-red-700">Could not load vendors.</li>}
            </ul>
            <form onSubmit={(e) => handleAssign(e, o.id)} className="flex flex-wrap items-end gap-2">
              <label className="flex-1 basis-56">Vendor’s Google email
                <input name="email" type="email" required autoComplete="off" spellCheck={false} className="input mt-1" />
              </label>
              <button className="btn-outline whitespace-nowrap" disabled={save.isPending}>Make vendor</button>
            </form>
          </li>
        ))}
      </ul>
      </div>
    </>
  )
}
