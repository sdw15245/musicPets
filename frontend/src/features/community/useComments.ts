import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import type * as z from 'zod/mini'
import { api } from '../../shared/api/client'
import { nextPage, pageSchema } from '../../shared/api/pagination'
import { useGuestPlaceholder, useViewer } from '../auth/useViewer'
import { CommentSchema } from './schemas'

const PageSchema = pageSchema(CommentSchema)

export function useComments(postId: string, focusId?: string) {
  const viewer = useViewer()
  const placeholderData = useGuestPlaceholder<InfiniteData<z.infer<typeof PageSchema>, number>>(viewer.key, ['comments', postId, 'guest', focusId ?? null])
  return useInfiniteQuery({
    queryKey: ['comments', postId, viewer.key, focusId ?? null],
    enabled: viewer.ready,
    placeholderData,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => api.get(`/api/posts/${postId}/comments`, {
      schema: PageSchema, params: { page: pageParam, focus: pageParam === 0 ? focusId : undefined }, signal,
    }),
    getNextPageParam: nextPage,
  })
}

export function useCommentMutations(postId: string) {
  const client = useQueryClient()
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: ['comments', postId] }),
    client.invalidateQueries({ queryKey: ['posts'] }),
  ])
  const save = useMutation({
    mutationFn: ({ id, body, parentId = null }: { id?: string; body: string; parentId?: string | null }) => {
      const url = `/api/posts/${postId}/comments`
      return id
        ? api.put(`${url}/${id}`, { body }, { schema: CommentSchema })
        : api.post(url, { body, parentId }, { schema: CommentSchema })
    },
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/posts/${postId}/comments/${id}`) },
    onSuccess: refresh,
  })
  return { save, remove }
}
