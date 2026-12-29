import { Link, useLocation } from 'react-router-dom'
import { useCart } from '@/contexts/CartContext'
import { formatPrice } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Stepper } from '@/components/ui/Stepper'

export function CartPage() {
  const missing: string[] = useLocation().state?.missing ?? [] // set by Order again
  const { cart, increaseQuantity, decreaseQuantity, clearCart, subtotal, isEmpty } = useCart()

  if (isEmpty) {
    return (
      <EmptyState plate title="Your cart is empty" hint="Pick an outlet and add something from its menu.">
        <Button asChild><Link to="/outlets">See outlets</Link></Button>
      </EmptyState>
    )
  }

  return (
    <div className="page max-w-2xl">
      <h1 className="text-4xl">Your cart</h1>
      <p className="mb-6 mt-1 text-ink-soft">
        From <Link to={`/outlets/${cart.outlet_id}`} className="font-medium text-ink underline underline-offset-4">{cart.outlet_name}</Link>
      </p>

      {missing.length > 0 && (
        <p role="status" className="card mb-4">Not available right now, so left out: {missing.join(', ')}</p>
      )}

      <ul className="rows">
        {cart.items.map((item) => (
          <li key={item.menu_item_id} className="flex items-center gap-4 py-4">
            <div className="min-w-0 flex-1">
              <p className="break-words text-lg font-medium leading-snug">{item.item_name_snapshot}</p>
              <p className="tabular-nums text-ink-soft">{formatPrice(item.unit_price_snapshot)}</p>
            </div>
            <Stepper
              name={item.item_name_snapshot}
              quantity={item.quantity}
              onAdd={() => increaseQuantity(item.menu_item_id)}
              onRemove={() => decreaseQuantity(item.menu_item_id)}
            />
            <p className="w-16 text-right font-medium tabular-nums">{formatPrice(item.unit_price_snapshot * item.quantity)}</p>
          </li>
        ))}
      </ul>

      <p className="mt-4 flex justify-between px-4 text-xl font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{formatPrice(subtotal)}</span>
      </p>

      <div className="mt-6 grid gap-2">
        <Button asChild className="min-h-12 text-lg">
          <Link to={`/checkout?outlet=${cart.outlet_id}`}>Choose pickup time</Link>
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            if (window.confirm('Remove everything from your cart?')) clearCart()
          }}
        >
          Clear cart
        </Button>
      </div>
    </div>
  )
}
