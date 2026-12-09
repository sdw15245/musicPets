import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import * as z from 'zod/mini'
import { api } from '../../shared/api/client'
import { isSpotifyReauthorizationRequired, normalizeError } from '../../shared/api/error'
import { useAuthStore } from '../auth/useAuthStore'
import { CommunityTrackSchema } from './schemas'

/**
 * Spotify track search for the composer. `requestBlock` keeps the last rate-limit or reconnect failure after the query
 * changes, so the caller can pause automatic searching until a search succeeds again.
 */
export function useTrackSearch(query: string) {
  const [requestBlock, setRequestBlock] = useState<unknown>(null)
  const sessionId = useAuthStore(s => s.sessionId)
  const search = useQuery({
    queryKey: ['track-search', sessionId, query], enabled: !!query,
    queryFn: async ({ signal }) => {
      try {
        const response = await api.get('/api/tracks/search', { params: { q: query }, signal })
        const tracks = z.array(CommunityTrackSchema).parse(response.data)
        if (!signal.aborted) setRequestBlock(null)
        return tracks
      } catch (error) {
        const failure = normalizeError(error)
        if (!signal.aborted && (failure.status === 429 || isSpotifyReauthorizationRequired(failure))) setRequestBlock(failure)
        throw failure
      }
    },
    retry: false, staleTime: 60_000, refetchOnWindowFocus: false, refetchOnReconnect: false,
  })
  return { search, requestBlock }
}
