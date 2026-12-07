import { useEffect, useRef } from 'react'

/** Pin the existing controls after a deliberate upward scroll. Keep their place in the feed. */
export function useFeedToolbar() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const bar = ref.current
    const layout = bar?.closest<HTMLElement>('.community-layout')
    const header = layout?.closest('.community-page')?.querySelector('header')
    if (!bar || !layout || !header) return

    const measure = () => layout.style.setProperty('--feed-header-height', header.getBoundingClientRect().height + 'px')
    const observer = new ResizeObserver(measure)
    measure()
    observer.observe(header)

    let anchor = window.scrollY
    let revealed = false
    const onScroll = () => {
      const y = Math.max(0, window.scrollY)
      if (y === 0) anchor = 0
      else anchor = revealed ? Math.min(anchor, y) : Math.max(anchor, y)
      const next = y > 0 && (revealed ? y - anchor < 28 : anchor - y >= 28)
      if (next === revealed) return
      revealed = next
      anchor = y
      bar.toggleAttribute('data-revealed', next)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
    }
  }, [])
  return ref
}
