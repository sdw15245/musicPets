import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import type * as z from 'zod/mini'
import { api } from '../../shared/api/client'
import { nextPage, pageSchema } from '../../shared/api/pagination'
import { queryKeys } from '../../shared/api/queryKeys'
import { useGuestPlaceholder, useViewer } from '../auth/useViewer'
import { CommentSchema } from './schemas'
import { updateCachedPost } from './usePosts'

const PageSchema = pageSchema(CommentSchema)
type CommentInput = { id?: string; body: string; parentId?: string | null }

export function useComments(postId: string, focusId?: string) {
  const viewer = useViewer()
  const navigate = useNavigate()
  const client = useQueryClient()
  const postKey = queryKeys.comments.forPost(postId)
  const threadKey = (owner: string) => [...postKey, owner, focusId ?? null]
  const placeholderData = useGuestPlaceholder<InfiniteData<z.infer<typeof PageSchema>, number>>(viewer.key, threadKey('guest'))
  const feed = useInfiniteQuery({
    queryKey: threadKey(viewer.key),
    enabled: viewer.ready,
    placeholderData,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => api.get(`/api/posts/${postId}/comments`, {
      schema: PageSchema, params: { page: pageParam, focus: pageParam === 0 ? focusId : undefined }, signal,
    }),
    getNextPageParam: nextPage,
  })

  // 알림으로 열린 과거 대화에는 새 원댓글이 없다. 이때는 이전 대화를 다시 조회하지 않는다.
  const opensLatest = ({ id, parentId }: CommentInput) => !!focusId && !id && !parentId
  const refresh = async (change: number, openLatest = false) => {
    if (change) await updateCachedPost(client, viewer.key, postId, post => ({
      ...post, commentCount: Math.max(0, post.commentCount + change),
    }))
    return client.invalidateQueries({ queryKey: postKey, refetchType: openLatest ? 'none' : 'active' })
  }
  const save = useMutation({
    mutationFn: ({ id, body, parentId = null }: CommentInput) => {
      const url = `/api/posts/${postId}/comments`
      return id
        ? api.put(`${url}/${id}`, { body }, { schema: CommentSchema })
        : api.post(url, { body, parentId }, { schema: CommentSchema })
    },
    onSuccess: (_, input) => refresh(input.id ? 0 : 1, opensLatest(input)),
  })
  const remove = useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/posts/${postId}/comments/${id}`) },
    onSuccess: () => refresh(-1),
  })
  // 화면을 떠난 뒤 저장이 끝나도 다른 페이지에서 댓글로 돌아오지 않도록 호출별 콜백에서 이동한다.
  const saveComment = (input: CommentInput) => save.mutateAsync(input, {
    onSuccess: () => {
      if (opensLatest(input)) navigate('?comments=1', { replace: true })
    },
  })
  return { feed, saveComment, remove, busy: save.isPending || remove.isPending }
}
