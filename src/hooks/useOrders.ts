import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import type { Order } from '@/types/database'

const ORDER_COLUMNS = '*, order_items(*), outlets!orders_outlet_id_fkey(name)'

/** Refetches order queries whenever an order visible to this user changes. */
function useOrdersRealtime() {
  const qc = useQueryClient()

  useEffect(() => {
    const channel = supabase
      // Unique name: reusing one that is still closing throws
      .channel(`orders-${Math.random()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        void qc.invalidateQueries({ queryKey: ['orders'] })
      })
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [qc])
}

export function useOrders() {
  useOrdersRealtime()

  const query = useQuery({
    queryKey: ['orders'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(ORDER_COLUMNS)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Order[]
    },
  })

  return {
    ...query,
    orders: query.data ?? [],
  }
}

export function useOrder(id: string) {
  useOrdersRealtime()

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
