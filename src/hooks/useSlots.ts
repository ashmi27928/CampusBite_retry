import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Slot } from '@/types/database'

export function useSlots(outletId: string | null, date: string) {
  return useQuery({
    queryKey: ['slots', outletId, date],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('available_slots', { p_outlet_id: outletId, p_date: date })
      if (error) throw error
      return data as Slot[]
    },
    enabled: !!outletId && !!date,
  })
}
