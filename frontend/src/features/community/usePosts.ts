import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import type * as z from 'zod/mini'
import { api } from '../../shared/api/client'
import { nextPage, pageSchema } from '../../shared/api/pagination'
import { useGuestPlaceholder, useViewer } from '../auth/useViewer'
import { CommunityPostSchema } from './schemas'
import type { CommunityPost, FeedView } from './model'
import type { FeedSort } from './FeedSortMenu'

const PageSchema = pageSchema(CommunityPostSchema)
const postKeys = ['posts'] as const
export type PostInput = { trackUri: string; caption: string; tags: string[] }

type PostPage = z.infer<typeof PageSchema>

export function usePosts(view: FeedView, filter: string, pet: string | undefined, sort: FeedSort, query: string) {
  const viewer = useViewer()
  const params = [view, filter, pet, sort, query] as const
  const placeholderData = useGuestPlaceholder<InfiniteData<PostPage, number>>(viewer.key, [...postKeys, 'guest', ...params])
  return useInfiniteQuery({
    queryKey: [...postKeys, viewer.key, ...params],
    enabled: viewer.ready,
    placeholderData,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => api.get('/api/posts', {
      schema: PageSchema, params: { view: view === 'mine' ? 'mine' : 'all', filter, pet, sort, q: query || undefined, page: pageParam }, signal,
    }),
    getNextPageParam: nextPage,
  })
}

/** One post for its own page; ids that are not numbers never reach the API. */
export function usePost(id: string) {
  const viewer = useViewer()
  const placeholderData = useGuestPlaceholder<CommunityPost>(viewer.key, [...postKeys, 'guest', 'detail', id])
  return useQuery<CommunityPost>({
    queryKey: [...postKeys, viewer.key, 'detail', id], enabled: viewer.ready && /^\d+$/.test(id), placeholderData,
    queryFn: ({ signal }) => api.get('/api/posts/' + id, { schema: CommunityPostSchema, signal }),
  })
}

export function usePostMutations() {
  const client = useQueryClient()
  const pendingLikes = useRef(new Set<string>())
  const [pendingLikeIds, setPendingLikeIds] = useState<ReadonlySet<string>>(new Set())
  const refresh = () => client.invalidateQueries({ queryKey: postKeys })
  const save = useMutation({
    mutationFn: ({ id, ...body }: PostInput & { id?: string }) => id
      ? api.put(`/api/posts/${id}`, body, { schema: CommunityPostSchema })
      : api.post('/api/posts', body, { schema: CommunityPostSchema }),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/posts/${id}`) },
    onSuccess: refresh,
  })
  const like = useMutation({
    mutationFn: async ({ id, liked }: { id: string; liked: boolean }) => {
      const url = `/api/posts/${id}/like`
      if (liked) await api.put(url)
      else await api.delete(url)
    },
    onSuccess: refresh,
  })
  const likePost = async (input: { id: string; liked: boolean }) => {
    if (pendingLikes.current.has(input.id)) return false
    pendingLikes.current.add(input.id)
    setPendingLikeIds(new Set(pendingLikes.current))
    try { await like.mutateAsync(input); return true }
    // The mutation error is displayed by the feed; do not signal success to the card.
    catch { return false }
    finally {
      pendingLikes.current.delete(input.id)
      setPendingLikeIds(new Set(pendingLikes.current))
    }
  }
  return { save, remove, like, pendingLikeIds, likePost }
}
