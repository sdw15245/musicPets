import { useSyncExternalStore } from 'react'
import { mediaQueries } from '@seed-design/css/breakpoints'

// Match the layout on the first paint when the controls change at md.
const desktop = window.matchMedia(mediaQueries.md)
const isMobile = () => !desktop.matches
function subscribe(notify: () => void) {
  desktop.addEventListener('change', notify)
  return () => desktop.removeEventListener('change', notify)
}

export function useMobileViewport() {
  return useSyncExternalStore(subscribe, isMobile)
}
