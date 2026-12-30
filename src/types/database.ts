export type Role = 'student' | 'vendor' | 'admin'

export interface Profile {
  id: string
  email: string
  full_name: string
  student_id: string | null
  role: Role
  outlet_id: string | null // the outlet a vendor works at
  avatar_url: string | null
  is_active: boolean
  created_at: string
}

export interface Outlet {
  id: string
  name: string
  description: string | null
  location: string | null
  image_url: string | null
  banner_url: string | null
  opening_time: string | null
  closing_time: string | null
  slot_interval_minutes: number | null
  max_orders_per_slot: number | null
  preparation_capacity: number | null
  pickup_grace_minutes: number | null
  is_active: boolean // set by admins
  is_paused: boolean // set by the outlet's vendors
  fssai_licence: string | null // 14 digits
  closed_weekdays: number[] // 0 is Sunday
  closed_dates: string[] // YYYY-MM-DD
  created_at: string
  updated_at: string
}

export interface VendorInvite {
  email: string
  outlet_id: string
}

export interface MenuCategory {
  id: string
  outlet_id: string
  name: string
  sort_order: number | null
  created_at: string
}

export interface MenuItem {
  id: string
  outlet_id: string
  category_id: string | null
  name: string
  description: string | null
  price: number // stored in paise (INR minor units)
  image_url: string | null
  preparation_minutes: number | null
  is_available: boolean | null
  diet: 'veg' | 'egg' | 'nonveg' | null // null until the vendor marks it
  allergens: string[]
  daily_limit: number | null // portions per pickup day, null for no limit
  created_at: string
  updated_at: string
}

export interface Order {
  id: string
  order_number: string
  student_id: string | null // null once the student deletes their account
  student_name: string | null // first name
  note: string | null
  reject_reason: 'sold_out' | 'busy' | 'closing' | 'other' | null
  outlet_id: string
  pickup_slot_id: string | null
  subtotal: number
  total_amount: number
  payment_method: 'ONLINE' | 'PAY_AT_PICKUP'
  payment_status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'REFUND_PENDING'
  order_status: 'PLACED' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'COLLECTED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED' | 'UNCOLLECTED'
  scheduled_pickup_at: string | null
  preparation_start_at: string | null
  accepted_at: string | null
  ready_at: string | null
  collected_at: string | null
  created_at: string
  updated_at: string
  order_items: OrderItem[]
  outlets: { name: string } | null // null once the outlet is deactivated
}

export interface Slot {
  slot_start: string
  slot_end: string
  remaining: number
}

export interface OrderItem {
  id: string
  order_id: string
  menu_item_id: string | null
  item_name_snapshot: string
  unit_price_snapshot: number
  quantity: number
  preparation_minutes_snapshot: number | null
  total_price: number
}

export interface HelpRequest {
  id: string
  user_id: string
  order_id: string | null
  topic: 'order' | 'food' | 'account' | 'app' | 'data' | 'other'
  message: string
  reply: string | null
  replied_at: string | null
  solved_at: string | null
  created_at: string
}
