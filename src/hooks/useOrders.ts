import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { Order } from '@/types/database'

const ORDER_COLUMNS = '*, order_items(*), outlets!orders_outlet_id_fkey(name)'

/** How long an uncollected order counts. Matches limit_upcoming_orders in the database. */
export const NO_SHOW_DAYS = 30

export const ACTIVE_STATUSES: Order['order_status'][] = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY']

/** The signed-in student's latest orders. */
export function useOrders(studentId: string | undefined) {
  return useQuery({
    queryKey: ['orders', 'student', studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(ORDER_COLUMNS)
        .eq('student_id', studentId!)
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) throw error
      return data as Order[]
    },
    enabled: !!studentId,
  })
}

/** The latest collected orders, for ordering the same thing again. */
export function useCollectedOrders(studentId: string | undefined) {
  return useQuery({
    queryKey: ['orders', 'collected', studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(ORDER_COLUMNS)
        .eq('student_id', studentId!)
        .eq('order_status', 'COLLECTED')
        .order('collected_at', { ascending: false })
        .limit(8)
      if (error) throw error
      return data as Order[]
    },
    enabled: !!studentId,
  })
}

/** Pickup times of uncollected orders that still count, newest first. Three stop new orders. */
export function useNoShows() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['orders', 'no-shows', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('scheduled_pickup_at')
        .eq('student_id', user!.id)
        .eq('order_status', 'UNCOLLECTED')
        .eq('no_show_forgiven', false)
        .gt('scheduled_pickup_at', new Date(Date.now() - NO_SHOW_DAYS * 86_400_000).toISOString())
        .order('scheduled_pickup_at', { ascending: false })
      if (error) throw error
      return data.map((o) => o.scheduled_pickup_at as string)
    },
    enabled: !!user,
  })
}

/** One order, checked every 30 seconds until it is finished. Polling keeps students off the free plan's 200 live connections. */
export function useOrder(id: string) {
  return useQuery({
    queryKey: ['orders', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(ORDER_COLUMNS)
        .eq('id', id)
        .single()
      if (error) throw error
      return data as Order
    },
    enabled: !!id,
    refetchInterval: ({ state }) =>
      state.data && !ACTIVE_STATUSES.includes(state.data.order_status) ? false : 30_000,
  })
}

/** All active orders and the last 20 finished ones for an outlet, updated live. */
export function useOutletOrders(outletId: string | null | undefined) {
  const qc = useQueryClient()

  useEffect(() => {
    if (!outletId) return
    const channel = supabase
      // Unique name: reusing one that is still closing throws
      .channel(`orders-${Math.random()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `outlet_id=eq.${outletId}` },
        () => void qc.invalidateQueries({ queryKey: ['orders', 'outlet', outletId] })
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [qc, outletId])

  return useQuery({
    queryKey: ['orders', 'outlet', outletId],
    queryFn: async () => {
      const outletOrders = () => supabase.from('orders').select(ORDER_COLUMNS).eq('outlet_id', outletId!)
      const [active, finished] = await Promise.all([
        outletOrders().in('order_status', ACTIVE_STATUSES).order('scheduled_pickup_at'),
        outletOrders()
          .not('order_status', 'in', `(${ACTIVE_STATUSES.join(',')})`)
          .order('created_at', { ascending: false })
          .limit(20),
      ])
      if (active.error) throw active.error
      if (finished.error) throw finished.error
      return { active: active.data as Order[], finished: finished.data as Order[] }
    },
    enabled: !!outletId,
    refetchInterval: 60_000, // in case the live connection drops, and to notice when the internet does
    refetchIntervalInBackground: true,
  })
}

export function useUpdateOrderStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Order['order_status'] }) => {
      const { error } = await supabase.rpc('update_order_status', { p_order_id: id, p_status: status })
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['orders'] }),
  })
}
