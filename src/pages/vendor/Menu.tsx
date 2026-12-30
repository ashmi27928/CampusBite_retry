import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/contexts/AuthContext'
import { deleteMenuItem, getLeftToday, getMenuItems, saveMenuItem, setItemAvailable } from '@/services/outlets'
import { matchesSearch } from '@/lib/menu'
import { photoUrl, removePhoto, uploadPhoto } from '@/lib/photos'
import { errorText, formatPrice } from '@/lib/utils'
import type { MenuItem } from '@/types/database'
import { DietMark, dietLabels } from '@/components/DietMark'
import { PageHead } from '@/components/PageHead'
import { PhotoField } from '@/components/PhotoField'
import { SearchField } from '@/components/SearchField'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'

type Item = Awaited<ReturnType<typeof getMenuItems>>[number]

// The eight kinds that Indian food labels must name
const allergens = ['gluten', 'milk', 'egg', 'nuts', 'peanuts', 'soy', 'fish', 'shellfish']

/** Adds an item, or edits one. */
function ItemForm({ outletId, item, onDone }: { outletId: string; item?: Item; onDone?: () => void }) {
  const qc = useQueryClient()
  const formRef = useRef<HTMLFormElement>(null)
  const [photo, setPhoto] = useState(item?.image_url ?? null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['menu-items'] })
  const save = useMutation({
    mutationFn: async (f: FormData) => {
      const image_url = photo?.startsWith('data:') ? await uploadPhoto(outletId, photo) : photo
      setPhoto(image_url) // a second try must not upload it again
      await saveMenuItem(outletId, item?.id ?? null, String(f.get('category')).trim(), {
        name: String(f.get('name')).trim(),
        description: String(f.get('description')).trim() || null,
        price: Math.round(Number(f.get('price')) * 100),
        preparation_minutes: Number(f.get('prep')),
        diet: f.get('diet') as MenuItem['diet'],
        allergens: f.getAll('allergen').map(String),
        daily_limit: Number(f.get('limit')) || null,
        image_url,
      })
      if (item && item.image_url !== image_url) await removePhoto(item.image_url)
    },
    onSuccess: async () => {
      await Promise.all([refresh(), qc.invalidateQueries({ queryKey: ['left-today', outletId] })])
      formRef.current?.reset()
      setPhoto(null)
      onDone?.()
    },
  })
  const remove = useMutation({ mutationFn: () => deleteMenuItem(item!), onSuccess: refresh })
  const error = save.error ?? remove.error
  const busy = save.isPending || remove.isPending

  useEffect(() => { if (item) formRef.current?.querySelector('input')?.focus() }, [item])

  return (
    <form ref={formRef} onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)) }} autoComplete="off" className="mt-4">
      {/* Off while saving, or the next item's text would be cleared with this one */}
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
      <label className="font-medium">Item name
        <input name="name" required maxLength={120} pattern=".*\S.*" defaultValue={item?.name} className="input mt-1 font-normal" />
      </label>
      <label className="font-medium">Category
        <input name="category" required maxLength={60} pattern=".*\S.*" list="categories" defaultValue={item?.menu_categories?.name} className="input mt-1 font-normal" />
      </label>
      <label className="font-medium">Price (₹)
        <input name="price" type="number" inputMode="decimal" required min="1" max="10000" step="0.01" defaultValue={item && item.price / 100} className="input mt-1 font-normal" />
      </label>
      <label className="font-medium">Preparation time (minutes)
        <input name="prep" type="number" inputMode="numeric" required min="0" max="1440" defaultValue={item?.preparation_minutes ?? 15} className="input mt-1 font-normal" />
      </label>
      <label className="font-medium">Food type
        <select name="diet" required defaultValue={item?.diet ?? ''} className="input mt-1 font-normal">
          <option value="" disabled>Choose one</option>
          {Object.entries(dietLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="font-medium">Portions a day (optional)
        <input name="limit" type="number" inputMode="numeric" min="1" max="1000" defaultValue={item?.daily_limit ?? ''} aria-describedby="limit-hint" className="input mt-1 font-normal" />
        <span id="limit-hint" className="mt-1 block text-sm font-normal text-ink-soft">How many Nomu may sell for one day. Leave empty for no limit.</span>
      </label>
      <label className="font-medium sm:col-span-2">Description (optional)
        <input name="description" maxLength={300} defaultValue={item?.description ?? ''} className="input mt-1 font-normal" />
      </label>
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 font-medium">Contains (optional)</legend>
        <div className="flex flex-wrap gap-2">
          {allergens.map((name) => (
            <label key={name} className="choice min-h-11 px-3.5 text-sm">
              <input type="checkbox" name="allergen" value={name} defaultChecked={item?.allergens.includes(name)} className="sr-only" />{name[0].toUpperCase() + name.slice(1)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2"><PhotoField label={item?.name ?? 'the new item'} value={photo} onChange={setPhoto} /></div>
      {error && <p role="alert" className="text-red-700 sm:col-span-2">{errorText(error)}</p>}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button className="flex-1" disabled={busy}>{save.isPending ? 'Saving…' : item ? 'Save changes' : 'Add item'}</Button>
        {item && (
          <>
            <button type="button" className="btn-outline" disabled={busy} onClick={onDone}>Close</button>
            <button
              type="button"
              className="btn-ghost text-red-700"
              aria-label={`Delete ${item.name}`}
              disabled={busy}
              onClick={() => { if (window.confirm(`Delete ${item.name} from the menu? If it’s only sold out, use the switch instead.`)) remove.mutate() }}
            >
              Delete
            </button>
          </>
        )}
      </div>
      </fieldset>
    </form>
  )
}

export function VendorMenu() {
  const outletId = useAuth().profile?.outlet_id
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<string>()

  const { data: items = [], isLoading, isLoadingError, error, refetch } = useQuery({
    queryKey: ['menu-items', outletId],
    queryFn: () => getMenuItems(outletId!),
    enabled: !!outletId,
  })
  const { data: left = {} } = useQuery({ queryKey: ['left-today', outletId], queryFn: () => getLeftToday(outletId!), enabled: !!outletId })
  const available = useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => setItemAvailable(id, on),
    onSettled: () => qc.invalidateQueries({ queryKey: ['menu-items'] }),
  })

  if (!outletId) return <EmptyState title="No outlet assigned" hint="Ask the campus admin to assign you to an outlet." />
  if (isLoading) return <PageSkeleton />
  if (isLoadingError) return <ErrorState message={error.message} onRetry={() => refetch()} />

  const categories = [...new Set(items.map((i) => i.menu_categories?.name).filter(Boolean))]

  return (
    <>
      <PageHead title="Menu" className="max-w-3xl" />
      <div className="page max-w-3xl">
      <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>

      <details className="card mb-6" open={items.length === 0}>
        <summary className="cursor-pointer py-1 font-semibold">Add an item</summary>
        <ItemForm outletId={outletId} />
      </details>

      {available.error && <p role="alert" className="card sticky top-3 md:top-20 z-20 mb-4 text-red-700">{errorText(available.error)}</p>}

      {items.length > 8 && <SearchField label="Search your menu" className="mb-4" value={search} onChange={(e) => setSearch(e.target.value)} />}

      <ul className="card rows py-1 empty:hidden">
        {items.filter((item) => matchesSearch(item, search.trim())).map((item) => (
          <li key={item.id} className="py-3">
            <div className="flex items-center gap-4">
              {item.image_url && <img src={photoUrl(item.image_url)} alt="" width={64} height={64} loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold leading-snug">{item.name}</p>
                <p className="text-ink-soft"><span className="tabular-nums text-ink">{formatPrice(item.price)}</span>, {item.menu_categories?.name ?? 'Other'}, {item.preparation_minutes} min</p>
                <p className="text-sm text-ink-soft">
                  {item.diet ? <DietMark diet={item.diet} /> : <span className="font-medium text-red-700">Food type not set</span>}
                  {item.daily_limit && <span className="ml-3">{left[item.id] ?? item.daily_limit} of {item.daily_limit} left today</span>}
                </p>
                <button
                  className="-ml-1 min-h-11 px-1 underline underline-offset-4"
                  aria-expanded={editing === item.id}
                  aria-label={`Edit ${item.name}`}
                  onClick={() => setEditing(editing === item.id ? undefined : item.id)}
                >
                  Edit
                </button>
              </div>
              <label className="flex min-h-11 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 text-sm">
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={`${item.name} available`}
                  className="switch"
                  checked={!!item.is_available}
                  disabled={available.isPending}
                  onChange={(e) => available.mutate({ id: item.id, on: e.target.checked })}
                />
                {item.is_available ? 'Available' : 'Sold out'}
              </label>
            </div>
            {editing === item.id && <ItemForm outletId={outletId} item={item} onDone={() => setEditing(undefined)} />}
          </li>
        ))}
      </ul>
      </div>
    </>
  )
}
