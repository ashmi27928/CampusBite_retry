import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getMenuItems, getOutlet } from '@/services/outlets'
import { useCart } from '@/contexts/CartContext'
import { cn, formatPrice, isOpenNow, openingStatus } from '@/lib/utils'
import { DietMark } from '@/components/DietMark'
import { BackLink } from '@/components/ui/BackLink'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { Stepper } from '@/components/ui/Stepper'

type MenuItem = Awaited<ReturnType<typeof getMenuItems>>[number]

export default function OutletDetail() {
  const { outletId } = useParams()
  const { addItem, increaseQuantity, decreaseQuantity, switchOutletConfirmation, cart, itemCount, subtotal } = useCart()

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
  menuItems.forEach((item) => {
    const cat = item.menu_categories?.name || 'Other'
    if (!categories[cat]) categories[cat] = []
    categories[cat].push(item)
  })

  return (
    <div className="page max-w-3xl">
      <BackLink to="/outlets">All outlets</BackLink>
      {outlet.banner_url && (
        <img src={outlet.banner_url} alt="" width={736} height={192} className="mb-4 h-48 w-full rounded-lg object-cover" />
      )}
      <h1 className="text-4xl">{outlet.name}</h1>
      {outlet.location && <p className="mt-1 text-lg text-ink-soft">{outlet.location}</p>}
      <p className={cn('mt-1 font-medium', isOpenNow(outlet) ? 'text-primary' : 'text-ink-soft')}>
        {openingStatus(outlet)}{!isOpenNow(outlet) && !outlet.is_paused && '. You can still order for later.'}
      </p>

      {menuFailed && <ErrorState message="The menu did not load. Check your connection." onRetry={() => refetch()} />}
      {!menuFailed && menuItems.length === 0 && <EmptyState title="Nothing on the menu right now" hint="Check back later, or try another outlet." />}

      {Object.keys(categories).length > 3 && (
        <nav aria-label="Menu sections" className="mt-6 flex flex-wrap gap-x-5">
          {Object.keys(categories).map((name, i) => (
            <a key={name} href={`#section-${i}`} className="py-2 font-medium text-primary underline underline-offset-4">{name}</a>
          ))}
        </nav>
      )}

      {Object.entries(categories).map(([categoryName, items], i) => (
        <section key={categoryName} id={`section-${i}`} className="mt-8">
          <h2 className="mb-3 text-2xl">{categoryName}</h2>
          <ul className="rows">
            {items.map((item) => {
              const quantity = cart.items.find((i) => i.menu_item_id === item.id)?.quantity ?? 0
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-4"
                  onClick={(e) => {
                    // "Add" and the stepper replace each other, which would drop keyboard focus
                    const row = e.currentTarget
                    requestAnimationFrame(() => {
                      if (document.activeElement === document.body) row.querySelector<HTMLElement>('button:last-of-type')?.focus()
                    })
                  }}
                >
                  <div className="min-w-0">
                    <h3 className="break-words text-lg font-medium leading-snug">{item.name}</h3>
                    {item.description && <p className="text-ink-soft">{item.description}</p>}
                    <p className="flex flex-wrap items-center gap-x-3 text-ink-soft">
                      <span className="font-medium tabular-nums text-ink">{formatPrice(item.price)}</span>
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
                  ) : (
                    <button onClick={() => handleAddItem(item)} aria-label={`Add ${item.name}`} className="btn-outline shrink-0">Add</button>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {itemCount > 0 && (
        <div className="action-bar mt-8">
          <p className="min-w-0">
            <span className="block text-lg font-semibold tabular-nums leading-tight">{formatPrice(subtotal)}</span>
            <span className="block truncate text-sm text-ink-soft">
              {itemCount} {itemCount === 1 ? 'item' : 'items'}{cart.outlet_id !== outlet.id && ` from ${cart.outlet_name}`}
            </span>
          </p>
          <Button asChild className="shrink-0">
            <Link to="/cart">View cart</Link>
          </Button>
        </div>
      )}
    </div>
  )
}
