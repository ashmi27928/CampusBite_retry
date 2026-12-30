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

export async function rateOrder(orderId: string, rating: number, onTime: boolean, comment: string) {
  const { error } = await supabase.rpc('rate_order', { p_order_id: orderId, p_rating: rating, p_on_time: onTime, p_comment: comment })
  if (error) throw error
}

/** Outlet id to its average stars. Outlets rated by fewer than 10 students are left out. */
export async function getRatings(): Promise<Record<string, { rating: number; students: number }>> {
  const { data, error } = await supabase.rpc('outlet_ratings')
  if (error) throw error
  return Object.fromEntries((data as { outlet_id: string; rating: number; students: number }[]).map(({ outlet_id, ...r }) => [outlet_id, r]))
}

/** The last 14 pickup days, for each outlet with orders. Admins only. */
export async function getTrialResults() {
  const { data, error } = await supabase.rpc('trial_results')
  if (error) throw error
  return data as OutletResults[]
}

export interface OutletFeedback {
  ratings: number
  average: number | null
  answers: number
  on_time: number
  comments: { rating: number | null; on_time: boolean | null; text: string }[]
}

/** What students said about the signed-in vendor's outlet, without names. */
export async function getMyFeedback() {
  const { data, error } = await supabase.rpc('my_outlet_feedback')
  if (error) throw error
  return data as OutletFeedback
}
