import { useLayoutEffect, useRef, useState } from 'react'
import { scrollBehavior } from '../../shared/motion'
import type { CommunityComment } from './schemas'

// 알림으로 연 댓글, 폼을 열었던 버튼, 저장한 댓글은 서로 다른 시점에 화면에 나타난다.
export function useCommentFocus(postId: string, focusCommentId: string | undefined, comments: CommunityComment[], formBusy: boolean) {
  const focusedTarget = useRef<string | null>(null)
  const [confirmation, setConfirmation] = useState<{ id: string; revision: number } | null>(null)
  const confirmedCommentRef = useRef<HTMLLIElement>(null)
  const revealedRevision = useRef(0)
  const formTriggerRef = useRef<HTMLButtonElement | null>(null)

  useLayoutEffect(() => {
    if (!focusCommentId) {
      focusedTarget.current = null
      return
    }
    if (focusedTarget.current === focusCommentId) return
    const target = document.getElementById(`comment-${postId}-${focusCommentId}`)
    if (!target || target.closest('[hidden]')) return
    focusedTarget.current = focusCommentId
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'center', behavior: scrollBehavior() })
  }, [focusCommentId, postId, comments])

  useLayoutEffect(() => {
    if (formBusy) return
    const trigger = formTriggerRef.current
    formTriggerRef.current = null
    if (trigger?.isConnected && !trigger.closest('[hidden]')) trigger.focus()
  }, [formBusy])

  useLayoutEffect(() => {
    const element = confirmedCommentRef.current
    if (!confirmation || !element || revealedRevision.current === confirmation.revision) return
    revealedRevision.current = confirmation.revision
    if (element.closest('[hidden]')) return
    element.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
  }, [confirmation, comments])

  const confirmComment = (id: string) => setConfirmation(current => ({ id, revision: (current?.revision ?? 0) + 1 }))
  return { formTriggerRef, confirmedCommentRef, confirmation, confirmComment }
}
