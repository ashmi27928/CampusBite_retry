import { useQuery } from '@tanstack/react-query'
import { getFirstSlots, getOutlets } from '@/services/outlets'

export function useOutlets() {
  return useQuery({
    queryKey: ['outlets'],
    queryFn: () => getOutlets(),
  })
}

export function useFirstSlots() {
  return useQuery({ queryKey: ['outlets', 'first-slots'], queryFn: getFirstSlots })
}
