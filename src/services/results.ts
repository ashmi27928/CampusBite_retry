import { supabase } from '@/lib/supabase'
import type { Order } from '@/types/database'

export interface OutletResults {
  id: string
  name: string
  orders: number
  statuses: Partial<Record<Order['order_status'], number>>
  days: { day: string; orders: number }[]
  times: { time: string; orders: number }[] // busiest first
  answers: number
  on_time: number
  comments: { on_time: boolean; text: string }[]
}

export async function hasAnswered(orderId: string) {
  const { data, error } = await supabase.from('feedback').select('id').eq('order_id', orderId).maybeSingle()
  if (error) throw error
  return !!data
}

export async function answerOnTime(orderId: string, onTime: boolean, comment: string) {
  const { error } = await supabase.rpc('answer_on_time', { p_order_id: orderId, p_on_time: onTime, p_comment: comment })
  if (error) throw error
}

/** The last 14 pickup days, for each outlet with orders. Admins only. */
export async function getTrialResults() {
  const { data, error } = await supabase.rpc('trial_results')
  if (error) throw error
  return data as OutletResults[]
}
