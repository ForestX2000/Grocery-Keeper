import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import type { ExpiringBatch, StopListEntry } from '../types'

export function useInventoryAlerts(enabled = true) {
  const expiring = useQuery({
    queryKey: ['expiring-batches', 3],
    queryFn: ({ signal }) => api.get<ExpiringBatch[]>('/recommendations/expiring', {
      params: { days: 3 }, signal,
    }).then(r => r.data),
    enabled,
  })
  const stopList = useQuery({
    queryKey: ['stop-list'],
    queryFn: ({ signal }) => api.get<StopListEntry[]>('/stop-list', {
      params: { active_only: true }, signal,
    }).then(r => r.data),
    enabled,
  })
  return { expiring, stopList }
}
