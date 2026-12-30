import { removePhoto } from '@/lib/photos'
import { supabase } from '@/lib/supabase'
import type { MenuItem, Outlet, Profile, VendorInvite } from '@/types/database'

export async function getOutlets(includeInactive = false): Promise<Outlet[]> {
  let query = supabase.from('outlets').select('*').order('name')
  if (!includeInactive) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Outlet[]
}

/** Outlet id to its first pickup time today or tomorrow. Outlets with none are left out. */
export async function getFirstSlots(): Promise<Record<string, string>> {
  const { data, error } = await supabase.rpc('first_slots')
  if (error) throw error
  return Object.fromEntries((data as { outlet_id: string; slot_start: string }[]).map((s) => [s.outlet_id, s.slot_start]))
}

export async function getOutlet(id: string): Promise<Outlet> {
  const { data, error } = await supabase
    .from('outlets')
    .select('*')
    .eq('id', id)
    .single()
  if (error) throw error
  return data as Outlet
}

type MenuItemWithCategory = MenuItem & { menu_categories: { name: string; sort_order: number } | null }

export async function getMenuItems(outletId: string): Promise<MenuItemWithCategory[]> {
  const { data, error } = await supabase
    .from('menu_items')
    .select('*, menu_categories(name, sort_order)')
    .eq('outlet_id', outletId)
    .order('name')
  if (error) throw error
  const position = (item: MenuItemWithCategory) => item.menu_categories?.sort_order ?? 9999 // no category goes last
  return (data ?? []).sort((a, b) => position(a) - position(b))
}

/** Everything on sale, for searching across outlets. */
export async function getAllMenuItems() {
  // shortcut: Supabase returns at most 1,000 rows, search in the database once the menus pass that
  const { data, error } = await supabase
    .from('menu_items')
    .select('id, name, price, outlet_id, menu_categories(name)')
    .eq('is_available', true)
    .order('name')
  if (error) throw error
  return data as unknown as (Pick<MenuItem, 'id' | 'name' | 'price' | 'outlet_id'> & { menu_categories: { name: string } | null })[]
}

export async function setItemAvailable(id: string, is_available: boolean) {
  const { error } = await supabase.from('menu_items').update({ is_available }).eq('id', id)
  if (error) throw error
}

/** Portions left today, for dishes with a daily limit. */
export async function getLeftToday(outletId: string): Promise<Record<string, number>> {
  const { data, error } = await supabase.rpc('left_today', { p_outlet_id: outletId })
  if (error) throw error
  return Object.fromEntries((data as { menu_item_id: string; portions: number }[]).map((d) => [d.menu_item_id, d.portions]))
}

/** Past orders keep the item's name and price. */
export async function deleteMenuItem(item: Pick<MenuItem, 'id' | 'image_url'>) {
  const { error } = await supabase.from('menu_items').delete().eq('id', item.id)
  if (error) throw error
  await removePhoto(item.image_url)
}

/** Adds an item, or changes the one with this id. */
export async function saveMenuItem(
  outletId: string,
  id: string | null,
  categoryName: string,
  item: Pick<MenuItem, 'name' | 'description' | 'price' | 'preparation_minutes' | 'diet' | 'allergens' | 'daily_limit' | 'image_url'>
) {
  const { data: found, error: findError } = await supabase
    .from('menu_categories')
    .select('id')
    .eq('outlet_id', outletId)
    .eq('name', categoryName)
    .limit(1)
  if (findError) throw findError

  let categoryId = found[0]?.id
  if (!categoryId) {
    const { data, error } = await supabase
      .from('menu_categories')
      .insert({ outlet_id: outletId, name: categoryName })
      .select('id')
      .single()
    if (error) throw error
    categoryId = data.id
  }

  const row = { ...item, outlet_id: outletId, category_id: categoryId }
  const { error } = id
    ? await supabase.from('menu_items').update(row).eq('id', id)
    : await supabase.from('menu_items').insert(row)
  if (error) throw error
}

export async function updateMyOutlet(outlet: Pick<Outlet, 'description' | 'opening_time' | 'closing_time' | 'max_orders_per_slot' | 'closed_weekdays' | 'closed_dates' | 'image_url'>) {
  const { error } = await supabase.rpc('update_my_outlet', {
    p_description: outlet.description,
    p_opening: outlet.opening_time,
    p_closing: outlet.closing_time,
    p_capacity: outlet.max_orders_per_slot,
    p_closed_weekdays: outlet.closed_weekdays,
    p_closed_dates: outlet.closed_dates,
    p_image_url: outlet.image_url,
  })
  if (error) throw error
}

export async function addOutlet(
  outlet: Pick<Outlet, 'name' | 'description' | 'location' | 'opening_time' | 'closing_time'>
) {
  const { error } = await supabase.from('outlets').insert(outlet)
  if (error) throw error
}

export async function updateOutlet(
  id: string,
  changes: Partial<Pick<Outlet, 'is_active' | 'opening_time' | 'closing_time' | 'max_orders_per_slot' | 'fssai_licence'>>
) {
  const { error } = await supabase.from('outlets').update(changes).eq('id', id)
  if (error) throw error
}

export async function setOutletPaused(paused: boolean) {
  const { error } = await supabase.rpc('set_outlet_paused', { p_paused: paused })
  if (error) throw error
}

export async function getVendors() {
  const [vendors, invites] = await Promise.all([
    supabase.from('profiles').select('id, email, outlet_id').eq('role', 'vendor').order('email'),
    supabase.from('vendor_invites').select('email, outlet_id').order('email'),
  ])
  if (vendors.error) throw vendors.error
  if (invites.error) throw invites.error
  return {
    vendors: vendors.data as Pick<Profile, 'id' | 'email' | 'outlet_id'>[],
    invites: invites.data as VendorInvite[],
  }
}

/** Makes a registered user a vendor, or invites the email so they become one when they first sign in. */
export async function assignVendor(email: string, outletId: string) {
  const { data, error } = await supabase.from('profiles').select('id, role').eq('email', email).maybeSingle()
  if (error) throw error
  if (data?.role === 'admin') throw new Error('An admin cannot also be a vendor')

  const { error: saveError } = data
    ? await supabase.from('profiles').update({ role: 'vendor', outlet_id: outletId }).eq('id', data.id)
    : await supabase.from('vendor_invites').upsert({ email, outlet_id: outletId })
  if (saveError) throw saveError
}

export async function removeVendor(id: string) {
  const { error } = await supabase.from('profiles').update({ role: 'student', outlet_id: null }).eq('id', id)
  if (error) throw error
}

export async function cancelInvite(email: string) {
  const { error } = await supabase.from('vendor_invites').delete().eq('email', email)
  if (error) throw error
}
