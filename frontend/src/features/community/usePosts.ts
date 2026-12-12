import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient, type QueryFilters } from '@tanstack/react-query'
import { useAuthStore } from '../auth/useAuthStore'
import type * as z from 'zod/mini'
import { api } from '../../shared/api/client'
import { nextPage, pageSchema } from '../../shared/api/pagination'
import { queryKeys } from '../../shared/api/queryKeys'
import { useGuestPlaceholder, useViewer, useViewerKey } from '../auth/useViewer'
import { CommunityPostSchema, PostLikeSchema } from './schemas'
import type { CommunityPost, FeedView } from './model'
import type { FeedSort } from './FeedSortMenu'
import type { PetFilter } from './useFeedParams'

const PageSchema = pageSchema(CommunityPostSchema)
const postKeys = queryKeys.posts
export type PostInput = { trackUri: string; caption: string; tags: string[] }

type PostFeed = InfiniteData<z.infer<typeof PageSchema>, number>

type FeedOptions = {
  view: FeedView
  filter?: PetFilter
  requestedPet?: string
  myPet?: string
  sort?: FeedSort
  query?: string
}

export function usePosts({ view, filter = 'all', requestedPet, myPet, sort = 'latest', query }: FeedOptions) {
  const viewer = useViewer()
  // 링크가 지정한 펫이 우선이다. 실제 비교 기준을 요청과 캐시에 똑같이 적용한다.
  const pet = filter === 'all' ? undefined : requestedPet ?? myPet
  const params = { view: view === 'mine' ? 'mine' : 'all', filter, pet, sort, q: query || undefined }
  const placeholderData = useGuestPlaceholder<PostFeed>(viewer.key, [...postKeys.lists('guest'), params])
  return useInfiniteQuery({
    queryKey: [...postKeys.lists(viewer.key), params],
    enabled: viewer.ready,
    placeholderData,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => api.get('/api/posts', {
      schema: PageSchema, params: { ...params, page: pageParam }, signal,
    }),
    getNextPageParam: nextPage,
  })
}

/** One post for its own page; ids that are not numbers never reach the API. */
export function usePost(id: string) {
  const viewer = useViewer()
  const placeholderData = useGuestPlaceholder<CommunityPost>(viewer.key, postKeys.detail('guest', id))
  return useQuery<CommunityPost>({
    queryKey: postKeys.detail(viewer.key, id), enabled: viewer.ready && /^\d+$/.test(id), placeholderData,
    queryFn: ({ signal }) => api.get('/api/posts/' + id, { schema: CommunityPostSchema, signal }),
  })
}

export function usePostMutations() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: postKeys.all })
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

// 저장 응답이 내 공감의 기준이다. 조회자별로 이미 받은 글만 바꾸고 순위는 서버가 다시 정한다.
async function applyLike(client: QueryClient, viewer: string, id: string, result: z.infer<typeof PostLikeSchema>) {
  const lists = postKeys.lists(viewer)
  const detail = postKeys.detail(viewer, id)
  const containingPost: QueryFilters = {
    queryKey: lists,
    predicate: query => client.getQueryData<PostFeed>(query.queryKey)?.pages.some(page => page.items.some(post => post.id === id)) ?? false,
  }
  await Promise.all([
    client.cancelQueries(containingPost),
    client.cancelQueries({ queryKey: detail, predicate: query => query.state.data !== undefined }),
  ])
  client.setQueryData<CommunityPost>(detail, post => post && { ...post, ...result })
  client.setQueriesData<PostFeed>(containingPost, feed => {
    if (!feed) return
    return {
      ...feed,
      pages: feed.pages.map(page => ({
        ...page, items: page.items.map(post => post.id === id ? { ...post, ...result } : post),
      })),
    }
  })
  void client.invalidateQueries({ queryKey: [...lists, { sort: 'popular' }] })
}

// Each mounted post observes its own failure. The key also guards duplicate clicks across navigation.
export function usePostLike(post: CommunityPost, placeholder: boolean, requireLogin: () => void) {
  const client = useQueryClient()
  const signedIn = useAuthStore(state => !!state.accessToken)
  const sessionId = useAuthStore(state => state.sessionId)
  const viewer = useViewerKey()
  const mutationKey = ['post-like', sessionId, post.id]
  const like = useMutation({
    mutationKey,
    mutationFn: (liked: boolean) => {
      const url = `/api/posts/${post.id}/like`
      return liked ? api.put(url, undefined, { schema: PostLikeSchema }) : api.delete(url, { schema: PostLikeSchema })
    },
    onSuccess: result => applyLike(client, viewer, post.id, result),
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
