import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { useViewerKey } from '../auth/useViewer'

// 상세에서 돌아오면 위쪽 글의 플레이어와 댓글이 접혀 문서 높이가 달라진다.
let lastCard: { entry: string; viewer: string; path: string; top: number } | undefined

export function useFeedReturn(ready: boolean) {
  const list = useRef<HTMLDivElement>(null)
  const { key } = useLocation()
  const navigation = useNavigationType()
  const viewer = useViewerKey()

  function remember(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const link = event.target.closest<HTMLAnchorElement>('a[href^="/community/posts/"]')
    const card = link?.closest('article')
    if (link && card) lastCard = { entry: key, viewer, path: link.pathname, top: card.getBoundingClientRect().top }
  }

  useLayoutEffect(() => {
    const saved = lastCard
    if (!ready || navigation !== 'POP' || saved?.entry !== key || saved.viewer !== viewer) return
    // 브라우저가 뒤로 가기의 기본 스크롤 복원을 끝낸 뒤 높이 차이만 보정한다.
    const frame = requestAnimationFrame(() => {
      const card = list.current?.querySelector(`a[href="${CSS.escape(saved.path)}"]`)?.closest('article')
      if (card) window.scrollBy({ top: card.getBoundingClientRect().top - saved.top, behavior: 'instant' })
      lastCard = undefined
    })
    return () => cancelAnimationFrame(frame)
  }, [key, navigation, ready, viewer])

  return { ref: list, onClickCapture: remember }
}
