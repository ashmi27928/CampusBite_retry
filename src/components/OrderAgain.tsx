import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { useCart } from '@/contexts/CartContext'
import { errorText } from '@/lib/utils'
import { getMenuItems } from '@/services/outlets'
import type { Order } from '@/types/database'

/** Fills the cart with a past order, at today's prices. */
export function OrderAgain({ order, outletName, variant }: { order: Order; outletName: string; variant?: 'outline' }) {
  const { addItem, clearCart, isEmpty } = useCart()
  const navigate = useNavigate()
  const orderAgain = useMutation({
    mutationFn: () => getMenuItems(order.outlet_id),
    onSuccess: (menu) => {
      const lines = order.order_items.map((line) => ({
        line,
        item: menu.find((m) => m.id === line.menu_item_id && m.is_available),
      }))
      if (!lines.some(({ item }) => item)) return
      if (!isEmpty && !window.confirm('Replace what’s in your cart with this order?')) return
      clearCart()
      for (const { line, item } of lines) {
        if (!item) continue
        addItem({
          menu_item_id: item.id,
          item_name_snapshot: item.name,
          unit_price_snapshot: item.price,
          quantity: line.quantity,
          preparation_minutes_snapshot: item.preparation_minutes,
          outlet_id: order.outlet_id,
          outlet_name: outletName,
        })
      }
      navigate('/cart', { state: { missing: lines.filter(({ item }) => !item).map(({ line }) => line.item_name_snapshot) } })
    },
  })
  const nothingLeft = orderAgain.data && !orderAgain.data.some((m) => m.is_available && order.order_items.some((i) => i.menu_item_id === m.id))

  return (
    <>
      <Button variant={variant} className="w-full" disabled={orderAgain.isPending} onClick={() => orderAgain.mutate()}>Order again</Button>
      {(nothingLeft || orderAgain.error) && (
        <p role="alert" className="mt-3 text-red-700">
          {orderAgain.error ? errorText(orderAgain.error) : 'Nothing from this order is available right now.'}
        </p>
      )}
    </>
  )
}
