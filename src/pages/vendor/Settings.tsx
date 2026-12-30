import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHead } from '@/components/PageHead'
import { PhotoField } from '@/components/PhotoField'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { useAuth } from '@/contexts/AuthContext'
import { removePhoto, uploadPhoto } from '@/lib/photos'
import { campusDate, dayLabel, errorText } from '@/lib/utils'
import { getOutlet, updateMyOutlet } from '@/services/outlets'
import type { Outlet } from '@/types/database'

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function SettingsForm({ outlet }: { outlet: Outlet }) {
  const qc = useQueryClient()
  const [photo, setPhoto] = useState(outlet.image_url)
  const [dates, setDates] = useState(outlet.closed_dates.filter((d) => d >= campusDate()))
  const [newDate, setNewDate] = useState('')
  const save = useMutation({
    mutationFn: async (f: FormData) => {
      const image_url = photo?.startsWith('data:') ? await uploadPhoto(outlet.id, photo) : photo
      await updateMyOutlet({
        description: String(f.get('description')),
        opening_time: String(f.get('opening')),
        closing_time: String(f.get('closing')),
        max_orders_per_slot: Number(f.get('capacity')),
        closed_weekdays: f.getAll('weekday').map(Number),
        closed_dates: dates,
        image_url,
      })
      setPhoto(image_url)
      if (outlet.image_url !== image_url) await removePhoto(outlet.image_url)
    },
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['outlet', outlet.id] }), qc.invalidateQueries({ queryKey: ['outlets'] })]),
  })

  return (
    <form className="card space-y-6" onChange={() => save.reset()} onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)) }}>
      <div className="grid grid-cols-2 gap-4 max-[359px]:grid-cols-1">
        <label className="font-semibold">Opens
          <input name="opening" type="time" required defaultValue={outlet.opening_time?.slice(0, 5)} className="input mt-1 font-normal" />
        </label>
        <label className="font-semibold">Closes
          <input name="closing" type="time" required defaultValue={outlet.closing_time?.slice(0, 5)} className="input mt-1 font-normal" />
        </label>
      </div>
      <label className="block font-semibold">Orders for each pickup time
        <input name="capacity" type="number" inputMode="numeric" min="1" max="1000" required defaultValue={outlet.max_orders_per_slot ?? 20} className="input mt-1 font-normal" />
        <span className="mt-1 block text-sm font-normal text-ink-soft">Pickup times are every {outlet.slot_interval_minutes ?? 15} minutes. A full one is not offered to more students.</span>
      </label>
      <fieldset>
        <legend className="mb-2 font-semibold">Closed every week on</legend>
        <div className="flex flex-wrap gap-2">
          {weekdays.map((name, i) => (
            <label key={name} className="choice min-h-11 px-3.5">
              <input type="checkbox" name="weekday" value={i} defaultChecked={outlet.closed_weekdays.includes(i)} className="sr-only" />{name}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="closed-date" className="mb-1 block font-semibold">Closed on these dates</label>
        <div className="flex flex-wrap gap-2">
          <input id="closed-date" type="date" min={campusDate()} value={newDate} onChange={(e) => setNewDate(e.target.value)} className="input flex-1 basis-40" />
          <button type="button" className="btn-outline shrink-0" disabled={!newDate || dates.includes(newDate)} onClick={() => { setDates([...dates, newDate].sort()); setNewDate(''); save.reset() }}>Add date</button>
        </div>
        <ul className="mt-2 empty:hidden">
          {dates.map((d) => (
            <li key={d} className="flex min-h-11 items-center justify-between gap-4">
              {dayLabel(d)}
              <button type="button" className="min-h-11 px-1 text-ink-soft underline underline-offset-4" aria-label={`Remove ${dayLabel(d)}`} onClick={() => { setDates(dates.filter((other) => other !== d)); save.reset() }}>Remove</button>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-sm text-ink-soft">Orders already placed for a closed day stay in your list. Reject the ones you can’t make.</p>
      </div>
      <label className="block font-semibold">What you sell
        <input name="description" maxLength={200} defaultValue={outlet.description ?? ''} placeholder="Dosas, meals and coffee" className="input mt-1 font-normal" />
      </label>
      <div>
        <p className="mb-2 font-semibold">Outlet photo</p>
        <PhotoField label="your outlet" value={photo} onChange={(value) => { setPhoto(value); save.reset() }} />
      </div>
      {save.error && <p role="alert" className="text-red-700">{errorText(save.error)}</p>}
      <p role="status" className="font-semibold text-ready empty:hidden">{save.isSuccess && 'Settings saved.'}</p>
      <Button className="w-full" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save settings'}</Button>
    </form>
  )
}

export function VendorSettings() {
  const outletId = useAuth().profile?.outlet_id
  const { data: outlet, isLoading, isLoadingError, error, refetch } = useQuery({ queryKey: ['outlet', outletId], queryFn: () => getOutlet(outletId!), enabled: !!outletId })

  if (!outletId) return <EmptyState title="No outlet assigned" hint="Ask the campus admin to assign you to an outlet." />
  if (isLoading) return <PageSkeleton />
  if (isLoadingError || !outlet) return <ErrorState message={error?.message ?? ''} onRetry={() => refetch()} />
  return (
    <>
      <PageHead title="Settings" className="max-w-2xl"><p>{outlet.name}. Ask an admin to change the name or location.</p></PageHead>
      <div className="page max-w-2xl"><SettingsForm outlet={outlet} /></div>
    </>
  )
}
