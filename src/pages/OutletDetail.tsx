import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getMenuItems, getOutlet } from '@/services/outlets'
import { useCart } from '@/contexts/CartContext'
import { groupOptions, matchesSearch } from '@/lib/menu'
import { cn, formatPrice, isOpenNow, openingStatus } from '@/lib/utils'
import { DietMark } from '@/components/DietMark'
import { Burner } from '@/components/Burner'
import { PageHead } from '@/components/PageHead'
import { SearchField } from '@/components/SearchField'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { Stepper } from '@/components/ui/Stepper'

type MenuItem = Awaited<ReturnType<typeof getMenuItems>>[number]
type Dish = ReturnType<typeof groupOptions<MenuItem>>[number]

function DishRow({ dish, paused, onAdd }: { dish: Dish; paused: boolean; onAdd: (item: MenuItem) => void }) {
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
          <h3 className="break-words text-lg font-semibold leading-snug">{dish.name}</h3>
          {item.description && <p className="text-ink-soft">{item.description}</p>}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-ink-soft">
            <span className="text-lg font-semibold tabular-nums text-ink">{formatPrice(item.price)}</span>
            <DietMark diet={item.diet} />
            {!!item.preparation_minutes && <span>{item.preparation_minutes} min</span>}
            {!item.is_available && quantity > 0 && <span>Sold out</span>}
          </p>
        </div>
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
          <button onClick={() => onAdd(item)} aria-label={`Add ${item.name}`} className="btn-outline shrink-0">Add</button>
        )}
      </div>
      {dish.options.length > 1 && (
        <fieldset className="mt-2 flex flex-wrap gap-2">
          <legend className="sr-only">Options for {dish.name}</legend>
          {dish.options.map(({ label, item: option }) => (
            <label key={option.id} className="choice min-h-11 px-4">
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
      <PageHead
        title={outlet.name}
        back={{ to: '/outlets', label: 'All outlets' }}
        className="max-w-3xl"
        aside={<Burner lit={paused ? 0 : 60} jets={20} className="hidden w-24 text-primary sm:block" />}
      >
        {outlet.location && <p>{outlet.location}</p>}
        <p className="font-semibold text-ink">
          {openingStatus(outlet)}{paused ? '. You can still read the menu.' : outlet.opening_time && !isOpenNow(outlet) && '. You can still order for later.'}
        </p>
      </PageHead>

      {menuItems.length > 0 && (
        <div className="sticky top-0 z-20 mt-5 border-b-2 border-ink bg-white md:top-16">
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
                className={cn('btn-outline shrink-0 px-4', vegOnly && 'bg-ink text-white hover:bg-ink')}
              >
                Veg only
              </button>
            </div>
            {names.length > 1 ? (
              <nav aria-label="Menu sections" className="-mx-4 flex overflow-x-auto px-2 [scrollbar-width:none] md:[scrollbar-width:thin]">
                {names.map((name, i) => (
                  <a key={name} href={`#section-${i}`} className="flex min-h-12 shrink-0 items-center px-2.5 font-semibold hover:underline">{name}</a>
                ))}
              </nav>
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
        <section key={categoryName} id={`section-${i}`} className="mb-10 scroll-mt-[6.25rem] md:scroll-mt-[10.25rem]">
          {/* Stays under the search bar, so a long menu always says where you are */}
          <h2 className="sticky top-[7.25rem] z-10 -mx-4 truncate border-b-2 border-ink bg-white px-4 pb-2 pt-4 text-3xl leading-tight md:top-[11.25rem] md:mx-0 md:px-0 md:text-4xl">{categoryName}</h2>
          <ul className="divide-y divide-line">
            {groupOptions(items).map((dish) => <DishRow key={dish.name} dish={dish} paused={paused} onAdd={handleAddItem} />)}
          </ul>
        </section>
      ))}

      {itemCount > 0 && (
        <div className="on-dark action-bar">
          <p className="min-w-0">
            <span className="block text-2xl font-bold tabular-nums leading-tight">{formatPrice(subtotal)}</span>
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
