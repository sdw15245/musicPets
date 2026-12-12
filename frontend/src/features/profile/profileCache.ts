import type { QueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../shared/api/queryKeys'
import type { Me } from '../auth/schemas'
import { useAuthStore } from '../auth/useAuthStore'

// 프로필 수정은 갱신된 me를 반환하고, 새 분석은 내 펫과 도감을 서버에서 함께 변경한다.
export function profileChanged(client: QueryClient, sessionId: string, me?: Me) {
  if (useAuthStore.getState().sessionId !== sessionId) return
  const key = queryKeys.auth.me(sessionId)
  void client.cancelQueries({ queryKey: key })
  if (me) client.setQueryData(key, me)
  else void client.invalidateQueries({ queryKey: key })
  // 글과 댓글에 포함된 작성자 정보는 서버의 공개 이름과 현재 펫을 따른다.
  void client.invalidateQueries({ queryKey: queryKeys.posts.all })
  void client.invalidateQueries({ queryKey: queryKeys.comments.all })
}
