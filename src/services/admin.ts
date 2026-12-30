import { supabase } from '@/lib/supabase'
import type { HelpRequest, Order, Role } from '@/types/database'

export interface Person {
  id: string
  full_name: string
  email: string
  role: Role
  outlet: string | null
  is_active: boolean
  created_at: string
  no_shows: number
}

export interface InboxMessage extends Omit<HelpRequest, 'user_id' | 'order_id'> {
  full_name: string
  email: string
  order_number: string | null
  order_outlet: string | null
  order_status: Order['order_status'] | null
}

export interface Change {
  id: number
  created_at: string
  actor: string | null
  person: string | null
  outlet: string | null
  what: string
  item: string | null
  before: string | null
  after: string | null
}

async function call<T>(name: string, args?: object) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw error
  return data as T
}

export const findPeople = (search: string) => call<Person[]>('find_people', { p_search: search })
export const setBlocked = (person: string, blocked: boolean) => call<void>('set_blocked', { p_person: person, p_blocked: blocked })
export const forgiveNoShows = (person: string) => call<void>('forgive_no_shows', { p_person: person })
export const getInbox = () => call<InboxMessage[]>('help_inbox')
export const answerHelp = (id: string, reply: string, solved: boolean) => call<void>('answer_help', { p_id: id, p_reply: reply, p_solved: solved })
export const getChanges = (before: number | null) => call<Change[]>('admin_changes', { p_before: before })
export const getCrashes = () => call<{ page: string; error: string; times: number; last_seen: string }[]>('crash_list')
