import { supabase } from '@/lib/supabase'
import type { HelpRequest } from '@/types/database'

export async function updateMyName(name: string) {
  const { error } = await supabase.rpc('update_my_name', { p_name: name })
  if (error) throw error
}

export async function deleteMyAccount() {
  const { error } = await supabase.rpc('delete_my_account')
  if (error) throw error
}

/** Everything Nomu keeps about one person, as a file they can save. */
export async function downloadMyData(userId: string) {
  const mine = {
    profile: supabase.from('profiles').select('full_name, email, role, created_at').eq('id', userId),
    orders: supabase.from('orders').select('*, order_items(*)').eq('student_id', userId),
    ratings: supabase.from('feedback').select('*').eq('student_id', userId),
    help_messages: supabase.from('help_requests').select('*').eq('user_id', userId),
    notification_devices: supabase.from('push_subscriptions').select('endpoint, created_at').eq('user_id', userId),
  }
  const parts = await Promise.all(Object.entries(mine).map(async ([name, query]) => {
    const { data, error } = await query
    if (error) throw error
    return [name, data]
  }))
  const url = URL.createObjectURL(new Blob([JSON.stringify(Object.fromEntries(parts), null, 2)], { type: 'application/json' }))
  Object.assign(document.createElement('a'), { href: url, download: 'my-nomu-data.json' }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export async function getMyHelpRequests(userId: string) {
  // Admins can read everyone's, so ask only for your own
  const { data, error } = await supabase.from('help_requests').select('*').eq('user_id', userId).order('created_at', { ascending: false })
  if (error) throw error
  return data as HelpRequest[]
}

export async function askForHelp(topic: string, message: string, orderId: string | null) {
  const { error } = await supabase.rpc('ask_for_help', { p_topic: topic, p_message: message, p_order_id: orderId })
  if (error) throw error
}
