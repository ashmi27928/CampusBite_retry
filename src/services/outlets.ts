import { supabase } from '@/lib/supabase'
import type { MenuItem, Outlet } from '@/types/database'

export async function getOutlets(includeInactive = false): Promise<Outlet[]> {
  let query = supabase.from('outlets').select('*').order('name')
  if (!includeInactive) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Outlet[]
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

type MenuItemWithCategory = MenuItem & { menu_categories: { name: string } | null }

export async function getMenuItems(outletId: string, includeUnavailable = false): Promise<MenuItemWithCategory[]> {
  let query = supabase
    .from('menu_items')
    .select('*, menu_categories(name)')
    .eq('outlet_id', outletId)
    .order('name')
  if (!includeUnavailable) query = query.eq('is_available', true)
  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export async function updateMenuItem(id: string, changes: Partial<Pick<MenuItem, 'price' | 'is_available'>>) {
  const { error } = await supabase.from('menu_items').update(changes).eq('id', id)
  if (error) throw error
}

export async function addMenuItem(
  outletId: string,
  categoryName: string,
  item: Pick<MenuItem, 'name' | 'description' | 'price' | 'preparation_minutes'>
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

  const { error } = await supabase
    .from('menu_items')
    .insert({ ...item, outlet_id: outletId, category_id: categoryId })
  if (error) throw error
}

export async function addOutlet(
  outlet: Pick<Outlet, 'name' | 'description' | 'location' | 'opening_time' | 'closing_time'>
) {
  const { error } = await supabase.from('outlets').insert(outlet)
  if (error) throw error
}

export async function setOutletActive(id: string, isActive: boolean) {
  const { error } = await supabase.from('outlets').update({ is_active: isActive }).eq('id', id)
  if (error) throw error
}

export async function assignVendor(email: string, outletId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ role: 'vendor', outlet_id: outletId })
    .eq('email', email)
    .neq('role', 'admin') // an admin must not lock themselves out
    .select('id')
  if (error) throw error
  if (data.length === 0) throw new Error('No student or vendor has registered with that email')
}
