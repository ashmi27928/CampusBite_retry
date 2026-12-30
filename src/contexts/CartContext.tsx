import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { SIGN_OUT_EVENT } from '@/contexts/AuthContext'
import type { MenuItem } from '@/types/database'

interface CartItem {
  menu_item_id: string
  item_name_snapshot: string
  unit_price_snapshot: number // paise
  quantity: number
  preparation_minutes_snapshot: number | null
}

interface CartState {
  request_id: string // sent with the order, so a retry cannot create a second one; new whenever the items change
  outlet_id: string | null
  outlet_name: string | null
  items: CartItem[]
  note: string // for the kitchen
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
  setNote: (note: string) => void
  restoreCart: (cart: CartState) => void
  updateFromMenu: (menu: MenuItem[]) => void
  itemCount: number
  subtotal: number // paise
  isEmpty: boolean
  switchOutletConfirmation: (newOutletName: string) => boolean
}

const CartContext = createContext<CartContextType | undefined>(undefined)

export const STORAGE_KEY = 'nomu_cart'

const emptyCart = (): CartState => ({ request_id: crypto.randomUUID(), outlet_id: null, outlet_name: null, items: [], note: '' })

export function loadCart(): CartState {
  if (typeof window === 'undefined') return emptyCart()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyCart()
    const saved = JSON.parse(raw)
    return Array.isArray(saved?.items) ? { ...emptyCart(), ...saved } : emptyCart()
  } catch {
    return emptyCart()
  }
}

function saveCart(cart: CartState) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
  } catch {
    // Storage is full or blocked. The cart still works until the page closes.
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartState>(loadCart)

  useEffect(() => {
    saveCart(cart)
  }, [cart])

  useEffect(() => {
    // The next person on this phone must not get this cart
    const empty = () => setCart(emptyCart())
    // Another tab changed it. Without this, the last tab to change anything would win
    const reload = (e: StorageEvent) => { if (e.key === STORAGE_KEY) setCart(loadCart()) }
    window.addEventListener(SIGN_OUT_EVENT, empty)
    window.addEventListener('storage', reload)
    return () => {
      window.removeEventListener(SIGN_OUT_EVENT, empty)
      window.removeEventListener('storage', reload)
    }
  }, [])

  const itemCount = cart.items.reduce((sum, i) => sum + i.quantity, 0)
  const subtotal = cart.items.reduce((sum, i) => sum + i.unit_price_snapshot * i.quantity, 0)
  const isEmpty = cart.items.length === 0

  const addItem = useCallback<CartContextType['addItem']>((item) => {
    setCart((prev) => {
      // A cart holds one outlet; the caller confirms before switching
      const prevItems = prev.outlet_id === item.outlet_id ? prev.items : []

      const existing = prevItems.find((i) => i.menu_item_id === item.menu_item_id)
      const newItems = existing
        ? prevItems.map((i) =>
            i.menu_item_id === item.menu_item_id
              ? { ...i, quantity: i.quantity + (item.quantity ?? 1) }
              : i
          )
        : [
            ...prevItems,
            {
              menu_item_id: item.menu_item_id,
              item_name_snapshot: item.item_name_snapshot,
              unit_price_snapshot: item.unit_price_snapshot,
              quantity: item.quantity ?? 1,
              preparation_minutes_snapshot: item.preparation_minutes_snapshot ?? null,
            },
          ]

      return {
        request_id: crypto.randomUUID(),
        outlet_id: item.outlet_id,
        outlet_name: item.outlet_name,
        items: newItems,
        note: prev.outlet_id === item.outlet_id ? prev.note : '',
      }
    })
  }, [])

  const increaseQuantity = useCallback((menuItemId: string) => {
    setCart((prev) => ({
      ...prev,
      request_id: crypto.randomUUID(),
      items: prev.items.map((i) =>
        i.menu_item_id === menuItemId ? { ...i, quantity: i.quantity + 1 } : i
      ),
    }))
  }, [])

  const decreaseQuantity = useCallback((menuItemId: string) => {
    setCart((prev) => ({
      ...prev,
      request_id: crypto.randomUUID(),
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
      request_id: crypto.randomUUID(),
      items: prev.items.filter((i) => i.menu_item_id !== menuItemId),
    }))
  }, [])

  const clearCart = useCallback(() => {
    setCart(emptyCart())
  }, [])

  const setNote = useCallback((note: string) => setCart((prev) => ({ ...prev, note })), [])

  // Takes the menu's current names, prices and times, after the server says the cart is out of date
  const updateFromMenu = useCallback((menu: MenuItem[]) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.map((i) => {
        const now = menu.find((m) => m.id === i.menu_item_id)
        return now
          ? { ...i, item_name_snapshot: now.name, unit_price_snapshot: now.price, preparation_minutes_snapshot: now.preparation_minutes }
          : i
      }),
    }))
  }, [])

  const switchOutletConfirmation = useCallback((newOutletName: string) => {
    // Returns true if switch is allowed (cart empty or user confirms)
    if (cart.items.length === 0) return true
    return window.confirm(
      `Your cart has items from ${cart.outlet_name}. Empty it and start an order from ${newOutletName}?`
    )
  }, [cart])

  const value: CartContextType = {
    cart,
    addItem,
    increaseQuantity,
    decreaseQuantity,
    removeItem,
    clearCart,
    setNote,
    restoreCart: setCart,
    updateFromMenu,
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
