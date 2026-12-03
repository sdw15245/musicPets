import { useEffect, useRef, useState } from 'react'

/**
 * Flips `revealed` once the element first scrolls into view, so CSS can play its entrance a single time.
 * `rootMargin` can shrink the viewport (e.g. '0px 0px -20% 0px' waits until the top passes 80% of the screen);
 * unlike a high threshold, it still fires for elements taller than the screen.
 */
export function useRevealOnView<T extends HTMLElement = HTMLElement>(enabled = true, threshold = 0.1, rootMargin = '0px') {
  const sectionRef = useRef<T>(null)
  const [revealed, setRevealed] = useState(false)
  useEffect(() => {
    if (!enabled || !sectionRef.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setRevealed(true)
      observer.disconnect()
    }, { threshold, rootMargin })
    observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [enabled, threshold, rootMargin])
  return { sectionRef, revealed }
}
