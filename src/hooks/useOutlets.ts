import { useQuery } from '@tanstack/react-query'
import { getFirstSlots, getOutlets } from '@/services/outlets'
import { getRatings } from '@/services/results'

export function useOutlets() {
  return useQuery({
    queryKey: ['outlets'],
    queryFn: () => getOutlets(),
  })
}

export function useFirstSlots() {
  return useQuery({ queryKey: ['outlets', 'first-slots'], queryFn: getFirstSlots })
}

export function useRatings() {
  return useQuery({ queryKey: ['outlets', 'ratings'], queryFn: getRatings, staleTime: 5 * 60_000 })
}
