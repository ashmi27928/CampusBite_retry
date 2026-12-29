import { Link, useLocation } from 'react-router-dom'
import { useCart } from '@/contexts/CartContext'
import { formatPrice } from '@/lib/utils'
import { PageHead } from '@/components/PageHead'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Stepper } from '@/components/ui/Stepper'

export function CartPage() {
  const missing: string[] = useLocation().state?.missing ?? [] // set by Order again
  const { cart, increaseQuantity, decreaseQuantity, clearCart, subtotal, isEmpty } = useCart()

  if (isEmpty) {
    return (
      <EmptyState food="samosa" title="Your cart is empty" hint="Pick an outlet and add something from its menu.">
        <Button asChild><Link to="/outlets">See outlets</Link></Button>
      </EmptyState>
    )
  }

  return (
    <>
      <PageHead title="Your cart" className="max-w-2xl">
        From <Link to={`/outlets/${cart.outlet_id}`} className="font-semibold underline underline-offset-4">{cart.outlet_name}</Link>
      </PageHead>
      <div className="page max-w-2xl">

      {missing.length > 0 && (
        <p role="status" className="card mb-4">Not available right now, so left out: {missing.join(', ')}</p>
      )}

      <ul className="rows">
        {cart.items.map((item) => (
          <li key={item.menu_item_id} className="flex items-center gap-4 py-4">
            <div className="min-w-0 flex-1">
              <p className="break-words text-lg font-semibold leading-snug">{item.item_name_snapshot}</p>
              <p className="tabular-nums text-ink-soft">{formatPrice(item.unit_price_snapshot)}</p>
            </div>
            <Stepper
              name={item.item_name_snapshot}
              quantity={item.quantity}
              onAdd={() => increaseQuantity(item.menu_item_id)}
              onRemove={() => decreaseQuantity(item.menu_item_id)}
            />
            <p className="w-16 text-right font-semibold tabular-nums">{formatPrice(item.unit_price_snapshot * item.quantity)}</p>
          </li>
        ))}
      </ul>

      <Button
        variant="ghost"
        className="my-4"
        onClick={() => {
          if (window.confirm('Remove everything from your cart?')) clearCart()
        }}
      >
        Clear cart
      </Button>

      <div className="on-dark action-bar">
        <p>
          <span className="block text-sm">Total</span>
          <span className="block text-lg font-semibold tabular-nums leading-tight">{formatPrice(subtotal)}</span>
        </p>
        <Button asChild variant="accent">
          <Link to={`/checkout?outlet=${cart.outlet_id}`}>Choose pickup time</Link>
        </Button>
      </div>
      </div>
    </>
  )
}
