import { useSuspenseQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import { useAuthStore } from '../auth/useAuthStore'
import { analysisQuery } from './analysisQuery'

export function useAnalysis() {
  const sessionId = useAuthStore((s) => s.sessionId)
  const { key } = useLocation()
  return useSuspenseQuery(analysisQuery(sessionId, key))
}
