import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getLeftToday, getMenuItems, getOutlet } from '@/services/outlets'
import { useCart } from '@/contexts/CartContext'
import { groupOptions, matchesSearch } from '@/lib/menu'
import { cn, formatPrice, isOpenNow, openingStatus } from '@/lib/utils'
import { photoUrl } from '@/lib/photos'
import { DietMark } from '@/components/DietMark'
import { OutletPhoto, OutletRating } from '@/components/OutletCard'
import { BackLink } from '@/components/ui/BackLink'
import { SearchField } from '@/components/SearchField'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { Stepper } from '@/components/ui/Stepper'

type MenuItem = Awaited<ReturnType<typeof getMenuItems>>[number]
type Dish = ReturnType<typeof groupOptions<MenuItem>>[number]

const LOW = 5 // portions left before the menu says so

function DishRow({ dish, paused, left, onAdd }: { dish: Dish; paused: boolean; left: Record<string, number>; onAdd: (item: MenuItem) => void }) {
  const { cart, increaseQuantity, decreaseQuantity } = useCart()
  const quantityOf = (item: MenuItem) => cart.items.find((i) => i.menu_item_id === item.id)?.quantity ?? 0
  const [chosenId, setChosenId] = useState(
    () => (dish.options.find((o) => quantityOf(o.item) > 0) ?? dish.options.find((o) => o.item.is_available) ?? dish.options[0]).item.id
  )
  const { item } = dish.options.find((o) => o.item.id === chosenId) ?? dish.options[0]
  const quantity = quantityOf(item)

  return (
    <li
      className="py-4"
      onClick={(e) => {
        // "Add" and the stepper replace each other, which would drop keyboard focus
        const row = e.currentTarget
        requestAnimationFrame(() => {
          if (document.activeElement === document.body) row.querySelector<HTMLElement>('button:last-of-type')?.focus()
        })
      }}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-ink-soft"><DietMark diet={item.diet} /></p>
          <h3 className="break-words font-semibold leading-snug">{dish.name}</h3>
          {item.description && <p className="text-sm text-ink-soft">{item.description}</p>}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-ink-soft">
            <span className="text-base font-medium tabular-nums text-ink">{formatPrice(item.price)}</span>
            {!!item.preparation_minutes && <span>{item.preparation_minutes} min</span>}
            {!item.is_available && quantity > 0 && <span>Sold out</span>}
            {item.is_available && left[item.id] <= LOW && (
              <span className="font-semibold text-primary-dark">{left[item.id] ? `${left[item.id]} left today` : 'None left today'}</span>
            )}
          </p>
          {item.allergens.length > 0 && <p className="text-sm text-ink-soft">Contains {item.allergens.join(', ')}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-center gap-2">
        {item.image_url && <img src={photoUrl(item.image_url)} alt="" width={104} height={88} loading="lazy" className="h-[5.5rem] w-[6.5rem] rounded-xl object-cover" />}
        {quantity > 0 ? (
          <Stepper
            name={item.name}
            quantity={quantity}
            onAdd={() => increaseQuantity(item.id)}
            onRemove={() => decreaseQuantity(item.id)}
          />
        ) : !item.is_available ? (
          <span className="shrink-0 text-ink-soft">Sold out</span>
        ) : !paused && (
          <button onClick={() => onAdd(item)} aria-label={`Add ${item.name}`} className="btn-outline min-h-11 w-[6.5rem] shrink-0 font-bold text-primary shadow-card hover:bg-primary-pale">Add</button>
        )}
        </div>
      </div>
      {dish.options.length > 1 && (
        <fieldset className="mt-2 flex flex-wrap gap-2">
          <legend className="sr-only">Options for {dish.name}</legend>
          {dish.options.map(({ label, item: option }) => (
            <label key={option.id} className="choice min-h-11 px-3.5 text-sm">
              <input
                type="radio"
                name={`option-${dish.options[0].item.id}`}
                className="sr-only"
                checked={option.id === item.id}
                onChange={() => setChosenId(option.id)}
              />
              {label || formatPrice(option.price)}
              {quantityOf(option) > 0 && <span className="ml-1.5 tabular-nums">× {quantityOf(option)}</span>}
            </label>
          ))}
        </fieldset>
      )}
    </li>
  )
}

/** Links to the menu sections. The one on screen is marked and kept in view. */
function SectionNav({ names }: { names: string[] }) {
  const nav = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState(0)
  const key = names.join('|')

  useEffect(() => {
    // Only the band just under the sticky headings counts
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setCurrent(Number(entry.target.id.replace('section-', '')))
    }, { rootMargin: '-25% 0px -74% 0px' })
    document.querySelectorAll('[id^=section-]').forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [key])

  useEffect(() => {
    const link = nav.current?.children[current] as HTMLElement | undefined
    if (link) nav.current!.scrollLeft = link.offsetLeft - nav.current!.offsetLeft - 16
  }, [current])

  return (
    <nav ref={nav} aria-label="Menu sections" className="-mx-4 flex overflow-x-auto px-3 [scrollbar-width:none] md:[scrollbar-width:thin]">
      {names.map((name, i) => (
        <a key={name} href={`#section-${i}`} aria-current={i === current ? 'location' : undefined} className="group flex min-h-14 shrink-0 items-center px-1">
          <span className={cn('rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors', i === current ? 'border-ink bg-ink text-white' : 'border-line group-hover:border-ink-soft group-active:bg-wash')}>{name}</span>
        </a>
      ))}
    </nav>
  )
}

export default function OutletDetail() {
  const { outletId } = useParams()
  const { addItem, switchOutletConfirmation, cart, itemCount, subtotal } = useCart()
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  const [vegOnly, setVegOnly] = useState(false)

  const { data: outlet, isLoading: outletLoading } = useQuery({
    queryKey: ['outlet', outletId],
    queryFn: () => getOutlet(outletId!),
    enabled: !!outletId,
  })

  const { data: menuItems = [], isLoading: menuLoading, isLoadingError: menuFailed, refetch } = useQuery({
    queryKey: ['menu-items', outletId],
    queryFn: () => getMenuItems(outletId!),
    enabled: !!outletId,
  })

  // Only a hint. The database checks the limit when the order is placed
  const { data: left = {} } = useQuery({ queryKey: ['left-today', outletId], queryFn: () => getLeftToday(outletId!), enabled: !!outletId })

  if (outletLoading || menuLoading) return <PageSkeleton />

  if (!outlet) {
    return (
      <EmptyState title="Could not open this outlet" hint="Check your connection, or pick an outlet from the list.">
        <Button asChild><Link to="/outlets">See outlets</Link></Button>
      </EmptyState>
    )
  }

  const handleAddItem = (item: MenuItem) => {
    // If cart has items from another outlet, ask for confirmation
    if (cart.outlet_id && cart.outlet_id !== outlet.id && cart.items.length > 0) {
      if (!switchOutletConfirmation(outlet.name)) return
    }

    addItem({
      menu_item_id: item.id,
      item_name_snapshot: item.name,
      unit_price_snapshot: item.price,
      quantity: 1,
      preparation_minutes_snapshot: item.preparation_minutes,
      outlet_id: outlet.id,
      outlet_name: outlet.name,
    })
  }

  // Group menu items by category
  const categories: Record<string, MenuItem[]> = {}
  const shown = menuItems.filter((item) => (!vegOnly || item.diet === 'veg') && matchesSearch(item, search.trim()))
  shown.forEach((item) => {
    const cat = item.menu_categories?.name || 'Other'
    if (!categories[cat]) categories[cat] = []
    categories[cat].push(item)
  })

  const names = Object.keys(categories)
  const paused = !!outlet.is_paused

  return (
    <>
      <div className="mx-auto max-w-3xl px-4 pt-5 md:pt-8">
        <BackLink to="/outlets">All outlets</BackLink>
        <div className="card flex items-center justify-between gap-4 md:p-5">
          <div className="min-w-0">
            <h1 className="break-words text-2xl md:text-3xl">{outlet.name}</h1>
            <OutletRating outletId={outlet.id} />
            {outlet.description && <p className="text-ink-soft">{outlet.description}</p>}
            {outlet.location && <p className="text-sm text-ink-soft">{outlet.location}</p>}
            {outlet.fssai_licence && <p className="text-sm text-ink-soft">FSSAI licence {outlet.fssai_licence}</p>}
            <p className={cn('mt-1.5 text-sm font-semibold', isOpenNow(outlet) && 'text-ready')}>
              {openingStatus(outlet)}{paused ? '. You can still read the menu.' : outlet.opening_time && !isOpenNow(outlet) && '. You can still order for later.'}
            </p>
          </div>
          <OutletPhoto outlet={outlet} className="h-24 w-24 shrink-0 md:h-28 md:w-40" />
        </div>
      </div>

      {menuItems.length > 0 && (
        <div className="sticky top-0 z-20 mt-4 border-b border-line bg-white md:top-16">
          <div className="mx-auto max-w-3xl px-4 pt-3">
            <div className="flex gap-2">
              <SearchField
                label="Search this menu"
                className="min-w-0 flex-1"
                value={search}
                onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
              />
              <button
                aria-pressed={vegOnly}
                onClick={() => setVegOnly(!vegOnly)}
                className={cn('btn-outline shrink-0 px-4', 'border-ink/50', vegOnly && 'border-ready bg-ready text-white hover:border-ready')}
              >
                Veg only
              </button>
            </div>
            {names.length > 1 ? (
              <SectionNav names={names} />
            ) : <div className="h-3" />}
          </div>
        </div>
      )}

      <div className="page max-w-3xl pt-2 md:pt-4">
      {menuFailed && <ErrorState message="The menu did not load. Check your connection." onRetry={() => refetch()} />}
      {!menuFailed && menuItems.length === 0 && <EmptyState title="Nothing on the menu right now" hint="Check back later, or try another outlet." />}
      {menuItems.length > 0 && shown.length === 0 && (
        <EmptyState title="Nothing matches" hint={vegOnly ? 'Try a shorter word, or turn off Veg only.' : 'Try a shorter word.'} />
      )}

      {Object.entries(categories).map(([categoryName, items], i) => (
        <section key={categoryName} id={`section-${i}`} className="mb-6 scroll-mt-[7rem] md:scroll-mt-[11rem]">
          {/* Stays under the search bar, so a long menu always says where you are */}
          <h2 className="sticky top-[7.25rem] z-10 -mx-4 truncate bg-white px-4 pb-2 pt-4 text-lg md:top-[11.25rem] md:mx-0 md:px-0 md:text-xl">{categoryName}</h2>
          <ul className="divide-y divide-line">
            {groupOptions(items).map((dish) => <DishRow key={dish.name} dish={dish} paused={paused} left={left} onAdd={handleAddItem} />)}
          </ul>
        </section>
      ))}

      {itemCount > 0 && (
        <div className="on-dark action-bar">
          <p className="min-w-0">
            <span className="block text-lg font-bold tabular-nums leading-tight">{formatPrice(subtotal)}</span>
            <span className="block truncate text-sm">
              {itemCount} {itemCount === 1 ? 'item' : 'items'}{cart.outlet_id !== outlet.id && ` from ${cart.outlet_name}`}
            </span>
          </p>
          <Button asChild variant="accent" className="shrink-0">
            <Link to="/cart">View cart</Link>
          </Button>
        </div>
      )}
      </div>
    </>
  )
}
