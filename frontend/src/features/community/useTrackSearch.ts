import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import * as z from 'zod/mini'
import { api } from '../../shared/api/client'
import { ApiError, isSpotifyReauthorizationRequired } from '../../shared/api/error'
import { useAuthStore } from '../auth/useAuthStore'
import { CommunityTrackSchema } from './schemas'

const TracksSchema = z.array(CommunityTrackSchema)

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
        const tracks = await api.get('/api/tracks/search', { schema: TracksSchema, params: { q: query }, signal })
        if (!signal.aborted) setRequestBlock(null)
        return tracks
      } catch (error) {
        // The client rejects with ApiError; a rate limit or lost Spotify link pauses automatic searching.
        if (!signal.aborted && error instanceof ApiError && (error.status === 429 || isSpotifyReauthorizationRequired(error))) setRequestBlock(error)
        throw error
      }
    },
    staleTime: 60_000, refetchOnWindowFocus: false, refetchOnReconnect: false,
  })
  return { search, requestBlock }
}
