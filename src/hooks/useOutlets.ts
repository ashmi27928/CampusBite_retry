import { useQuery } from '@tanstack/react-query'
import { getOutlets } from '@/services/outlets'

export function useOutlets() {
  return useQuery({
    queryKey: ['outlets'],
    queryFn: () => getOutlets(),
  })
}
