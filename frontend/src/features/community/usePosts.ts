import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient, type QueryFilters } from '@tanstack/react-query'
import { useAuthStore } from '../auth/useAuthStore'
import { useNavigationType } from 'react-router-dom'
import * as z from 'zod/mini'
import { api } from '../../shared/api/client'
import { queryKeys } from '../../shared/api/queryKeys'
import { useGuestPlaceholder, useViewer, useViewerKey } from '../auth/useViewer'
import { CommunityPostSchema, PostLikeSchema } from './schemas'
import type { CommunityPost, FeedView } from './model'
import type { FeedSort } from './FeedSortMenu'
import type { PetFilter } from './useFeedParams'

const PageSchema = z.object({
  items: z.array(CommunityPostSchema),
  nextCursor: z.nullable(z.string().check(z.minLength(1))),
  hasMore: z.boolean(),
}).check(z.refine(page => page.hasMore === (page.nextCursor !== null)))
const postKeys = queryKeys.posts
export type PostInput = { trackUri: string; caption: string; tags: string[] }

type PostFeed = InfiniteData<z.infer<typeof PageSchema>, string | null>

// 인기순에서 이미 본 글의 공감 수가 줄면 다음 묶음에 다시 나타날 수 있다.
export function visiblePosts(feed?: Pick<PostFeed, 'pages'>) {
  const posts = new Map<string, CommunityPost>()
  for (const page of feed?.pages ?? []) {
    for (const post of page.items) {
      if (!posts.has(post.id)) posts.set(post.id, post)
    }
  }
  return Array.from(posts.values())
}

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
  const navigation = useNavigationType()
  // 링크가 지정한 펫이 우선이다. 실제 비교 기준을 요청과 캐시에 똑같이 적용한다.
  const pet = filter === 'all' ? undefined : requestedPet ?? myPet
  const params = { view: view === 'mine' ? 'mine' : 'all', filter, pet, sort, q: query || undefined }
  const placeholderData = useGuestPlaceholder<PostFeed>(viewer.key, [...postKeys.lists('guest'), params])
  return useInfiniteQuery({
    queryKey: [...postKeys.lists(viewer.key), params],
    enabled: viewer.ready,
    placeholderData,
    // 상세에서 돌아오거나 Spotify 탭에서 복귀할 때 읽던 글의 순서를 유지한다.
    refetchOnMount: query => navigation !== 'POP' || query.state.isInvalidated,
    ...(sort === 'popular' && { staleTime: 0 }),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => api.get('/api/posts', {
      schema: PageSchema, params: { ...params, cursor: pageParam ?? undefined }, signal,
    }),
    getNextPageParam: last => last.nextCursor,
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

// 공감과 댓글은 조회자별로 이미 받은 글만 갱신한다. 재생 중인 카드의 위치를 바꾸지 않는다.
export async function updateCachedPost(client: QueryClient, viewer: string, id: string, update: (post: CommunityPost) => CommunityPost) {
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
  client.setQueryData<CommunityPost>(detail, post => post && update(post))
  client.setQueriesData<PostFeed>(containingPost, feed => {
    if (!feed) return
    return {
      ...feed,
      pages: feed.pages.map(page => ({
        ...page, items: page.items.map(post => post.id === id ? update(post) : post),
      })),
    }
  })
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
    onSuccess: result => updateCachedPost(client, viewer, post.id, current => ({ ...current, ...result })),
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
