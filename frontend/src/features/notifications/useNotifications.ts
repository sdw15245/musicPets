import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as z from 'zod/mini'
import { api } from '../../shared/api/client'
import { nextPage, pageSchema } from '../../shared/api/pagination'
import { useAuthStore } from '../auth/useAuthStore'

const NotificationSchema = z.object({
  id: z.string(), actor: z.string(), avatarSlug: z.nullable(z.string()),
  kind: z.enum(['LIKE', 'COMMENT', 'REPLY']), postId: z.string(), commentId: z.nullable(z.string()),
  createdAt: z.string(), read: z.boolean(),
  postPreview: z.optional(z.nullable(z.string())), commentPreview: z.optional(z.nullable(z.string())),
})
const PageSchema = z.extend(pageSchema(NotificationSchema), { unreadCount: z.number() })
const CountSchema = z.object({ count: z.number() })

export function useUnreadCount(enabled = true) {
  const sessionId = useAuthStore(s => s.sessionId)
  const signedIn = useAuthStore(s => !!s.accessToken)
  return useQuery({
    queryKey: ['notifications', sessionId, 'count'], enabled: signedIn && enabled, staleTime: 30_000, refetchInterval: 60_000,
    queryFn: async ({ signal }) => (await api.get('/api/notifications/unread-count', { schema: CountSchema, signal })).count,
  })
}
export function useNotifications() {
  const sessionId = useAuthStore(s => s.sessionId)
  return useInfiniteQuery({
    queryKey: ['notifications', sessionId, 'list'], initialPageParam: 0,
    queryFn: ({ signal, pageParam }) => api.get('/api/notifications', { schema: PageSchema, params: { page: pageParam }, signal }),
    getNextPageParam: nextPage,
  })
}
export function useReadNotification() {
  const sessionId = useAuthStore(s => s.sessionId)
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (id: string | null) => {
      await api.put('/api/notifications/' + (id ? encodeURIComponent(id) + '/read' : 'read'))
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['notifications', sessionId] }),
  })
}
