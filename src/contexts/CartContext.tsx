import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { MenuItem } from '@/types/database'

interface CartItem {
  menu_item_id: string
  item_name_snapshot: string
  unit_price_snapshot: number // paise
  quantity: number
  preparation_minutes_snapshot: number | null
}

interface CartState {
  outlet_id: string | null
  outlet_name: string | null
  items: CartItem[]
}

interface CartContextType {
  cart: CartState
  addItem: (item: {
    menu_item_id: string
    item_name_snapshot: string
    unit_price_snapshot: number
    quantity?: number
    preparation_minutes_snapshot?: number | null
    outlet_id: string
    outlet_name: string
  }) => void
  increaseQuantity: (menuItemId: string) => void
  decreaseQuantity: (menuItemId: string) => void
  removeItem: (menuItemId: string) => void
  clearCart: () => void
  itemCount: number
  subtotal: number // paise
  isEmpty: boolean
  switchOutletConfirmation: (newOutletId: string, newOutletName: string) => boolean
}

const CartContext = createContext<CartContextType | undefined>(undefined)

const STORAGE_KEY = 'campusbite_cart'

function loadCart(): CartState {
  if (typeof window === 'undefined') return { outlet_id: null, outlet_name: null, items: [] }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { outlet_id: null, outlet_name: null, items: [] }
    return JSON.parse(raw)
  } catch {
    return { outlet_id: null, outlet_name: null, items: [] }
  }
}

function saveCart(cart: CartState) {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartState>(loadCart)

  useEffect(() => {
    saveCart(cart)
  }, [cart])

  const itemCount = cart.items.reduce((sum, i) => sum + i.quantity, 0)
  const subtotal = cart.items.reduce((sum, i) => sum + i.unit_price_snapshot * i.quantity, 0)
  const isEmpty = cart.items.length === 0

  const addItem = useCallback((item) => {
    setCart((prev) => {
      // If cart has items from a different outlet, we require explicit switch
      if (prev.outlet_id && prev.outlet_id !== item.outlet_id && prev.items.length > 0) {
        // Don't auto-switch; caller must handle confirmation
        throw new Error('SWITCH_OUTLET')
      }

      const existing = prev.items.find((i) => i.menu_item_id === item.menu_item_id)
      const newItems = existing
        ? prev.items.map((i) =>
            i.menu_item_id === item.menu_item_id
              ? { ...i, quantity: i.quantity + (item.quantity ?? 1) }
              : i
          )
        : [
            ...prev.items,
            {
              menu_item_id: item.menu_item_id,
              item_name_snapshot: item.item_name_snapshot,
              unit_price_snapshot: item.unit_price_snapshot,
              quantity: item.quantity ?? 1,
              preparation_minutes_snapshot: item.preparation_minutes_snapshot ?? null,
            },
          ]

      return {
        outlet_id: item.outlet_id,
        outlet_name: item.outlet_name,
        items: newItems,
      }
    })
  }, [])

  const increaseQuantity = useCallback((menuItemId: string) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.map((i) =>
        i.menu_item_id === menuItemId ? { ...i, quantity: i.quantity + 1 } : i
      ),
    }))
  }, [])

  const decreaseQuantity = useCallback((menuItemId: string) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items
        .map((i) =>
          i.menu_item_id === menuItemId ? { ...i, quantity: Math.max(0, i.quantity - 1) } : i
        )
        .filter((i) => i.quantity > 0),
    }))
  }, [])

  const removeItem = useCallback((menuItemId: string) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.menu_item_id !== menuItemId),
    }))
  }, [])

  const clearCart = useCallback(() => {
    setCart({ outlet_id: null, outlet_name: null, items: [] })
  }, [])

  const switchOutletConfirmation = useCallback((newOutletId: string, newOutletName: string) => {
    // Returns true if switch is allowed (cart empty or user confirms)
    if (cart.items.length === 0) return true
    return window.confirm(
      `Your cart contains items from ${cart.outlet_name}. Switching to ${newOutletName} will clear your cart. Continue?`
    )
  }, [cart])

  const value: CartContextType = {
    cart,
    addItem,
    increaseQuantity,
    decreaseQuantity,
    removeItem,
    clearCart,
    itemCount,
    subtotal,
    isEmpty,
    switchOutletConfirmation,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used within CartProvider')
  return context
}
