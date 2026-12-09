import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../shared/api/client'
import { AnalysisSchema } from '../analysis/schemas'
import { acceptAnalysisResult, analysisDetailQuery, type AnalysisDetail } from '../analysis/analysisQuery'
import { useAuthStore } from '../auth/useAuthStore'

export function useAnalysisDetail(id: string, section: AnalysisDetail) {
  const sessionId = useAuthStore(s => s.sessionId)
  return useQuery(analysisDetailQuery(sessionId, id, section))
}

export function useRetryRecommendations() {
  const sessionId = useAuthStore((s) => s.sessionId)
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      api.post('/api/analysis/' + encodeURIComponent(id) + '/recommendations', undefined, { schema: AnalysisSchema, timeout: 180_000 }),
    onSuccess: data => acceptAnalysisResult(queryClient, sessionId, data),
  })
}
