import { queryOptions, type QueryClient } from '@tanstack/react-query'
import * as z from 'zod/mini'
import { api } from '../../shared/api/client'
import { queryKeys } from '../../shared/api/queryKeys'
import { AnalysisSchema, type AnalysisResult } from './schemas'
import { useAuthStore } from '../auth/useAuthStore'
import { SessionChangedError } from '../auth/session'

const MIN_ANALYSIS_REVEAL_MS = 2500
// 저장된 분석이 없으면 서버가 본문 없이 204로 답한다.
const LatestAnalysisSchema = z.optional(AnalysisSchema)

// 분석은 명시적으로 시작/재시도할 때만 실행한다. 화면 이동·탭 포커스로 재실행하지 않는다.
export function analysisQuery(sessionId: string) {
  return queryOptions({
    queryKey: queryKeys.analysis.run(sessionId),
    queryFn: async ({ client }) => {
      const startedAt = performance.now()
      const result = await api.post('/api/analysis', undefined, { schema: AnalysisSchema, timeout: 180_000 })
      // 결과를 먼저 저장하고 최소 공개 대기 중에도 상세 요청은 진행한다.
      await client.cancelQueries({ queryKey: latestAnalysisQuery(sessionId).queryKey, exact: true })
      if (useAuthStore.getState().sessionId !== sessionId) throw new SessionChangedError()
      saveLatest(client, sessionId, result)
      if (result.profilePending) void client.prefetchQuery(analysisDetailQuery(sessionId, result.id, 'profile'))
      if (result.recommendationsPending) void client.prefetchQuery(analysisDetailQuery(sessionId, result.id, 'recommendations'))
      const remaining = MIN_ANALYSIS_REVEAL_MS - (performance.now() - startedAt)
      if (remaining > 0) await new Promise<void>(resolve => window.setTimeout(resolve, remaining))
      if (useAuthStore.getState().sessionId !== sessionId) throw new SessionChangedError()
      return result
    },
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

function refreshHistory(client: QueryClient, sessionId: string) {
  return client.invalidateQueries({ queryKey: queryKeys.analysis.history(sessionId) })
}

function saveLatest(client: QueryClient, sessionId: string, result: AnalysisResult) {
  client.setQueryData(queryKeys.analysis.result(sessionId), result)
  void refreshHistory(client, sessionId)
}

// 서버는 사용자 잠금 안에서 갱신한 전체 결과를 돌려준다. 완료된 항목이 다시 대기 중이면 예전 응답이다.
export function acceptAnalysisResult(client: QueryClient, sessionId: string, result: AnalysisResult) {
  const previous = client.getQueryData<AnalysisResult | null>(queryKeys.analysis.result(sessionId))
  if (previous?.id !== result.id || (!previous.profilePending && result.profilePending)
    || (!previous.recommendationsPending && result.recommendationsPending)) return
  saveLatest(client, sessionId, result)
}

export function resetAnalysisRun(client: QueryClient, sessionId: string) {
  client.removeQueries({ queryKey: queryKeys.analysis.run(sessionId), exact: true })
}

export function refreshLatestAnalysis(client: QueryClient, sessionId: string) {
  return client.invalidateQueries({ queryKey: queryKeys.analysis.result(sessionId), exact: true })
}

export async function refreshAfterHistoryDeletion(client: QueryClient, sessionId: string) {
  resetAnalysisRun(client, sessionId)
  await Promise.all([refreshHistory(client, sessionId), refreshLatestAnalysis(client, sessionId)])
}

export type AnalysisDetail = 'profile' | 'recommendations'

export function analysisDetailQuery(sessionId: string, id: string, section: AnalysisDetail) {
  return queryOptions({
    queryKey: ['analysis-detail', sessionId, id, section],
    queryFn: async ({ client }) => {
      const path = section === 'profile' ? 'profile' : 'recommendations/initial'
      const result = await api.post(`/api/analysis/${encodeURIComponent(id)}/${path}`, undefined, { schema: AnalysisSchema, timeout: 60_000 })
      acceptAnalysisResult(client, sessionId, result)
      return result
    },
    staleTime: Infinity,
    retryOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

// 저장된 결과 조회와 분석 실행의 키를 분리해 화면 표시만으로 재분석하지 않는다.
export function latestAnalysisQuery(sessionId: string) {
  return queryOptions({
    queryKey: queryKeys.analysis.result(sessionId),
    queryFn: async ({ signal }) => (await api.get('/api/analysis/latest', { schema: LatestAnalysisSchema, signal, timeout: 15_000 })) ?? null,
    staleTime: Infinity,
    gcTime: Infinity,
  })
}
