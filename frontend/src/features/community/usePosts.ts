import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { useAuthStore } from '../auth/useAuthStore'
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
  return { save, remove }
}

// Each mounted post observes its own failure. The key also guards duplicate clicks across navigation.
export function usePostLike(post: CommunityPost, placeholder: boolean, requireLogin: () => void) {
  const client = useQueryClient()
  const signedIn = useAuthStore(state => !!state.accessToken)
  const sessionId = useAuthStore(state => state.sessionId)
  const mutationKey = ['post-like', sessionId, post.id]
  const like = useMutation({
    mutationKey,
    mutationFn: (liked: boolean) => {
      const url = `/api/posts/${post.id}/like`
      return liked ? api.put(url) : api.delete(url)
    },
    onSuccess: () => client.invalidateQueries({ queryKey: postKeys }),
  })
  return {
    liked: signedIn && post.liked,
    pending: placeholder || like.isPending,
    error: like.error,
    toggle(onSuccess: () => void) {
      if (!signedIn) return requireLogin()
      if (placeholder || client.isMutating({ mutationKey })) return
      like.mutate(!post.liked, { onSuccess })
    },
  }
}
