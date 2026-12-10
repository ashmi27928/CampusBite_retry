import { supabase } from '@/lib/supabase'
import type { Outlet } from '@/types/database'

export async function getOutlets(): Promise<Outlet[]> {
  const { data, error } = await supabase
    .from('outlets')
    .select('*')
    .eq('is_active', true)
    .order('name')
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

export async function getMenuItems(outletId: string) {
  const { data, error } = await supabase
    .from('menu_items')
    .select('*, menu_categories(name)')
    .eq('outlet_id', outletId)
    .eq('is_available', true)
    .order('name')
  if (error) throw error
  return data ?? []
}
