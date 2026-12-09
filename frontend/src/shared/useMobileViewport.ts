import { useSyncExternalStore } from 'react'
import { mediaQueries } from '@seed-design/css/breakpoints'

// Below SEED's md breakpoint. Use this rather than SEED `useBreakpointValue`: that store reports `base` until its first
// subscriber attaches after paint, so a desktop screen would briefly render the phone layout.
const desktop = window.matchMedia(mediaQueries.md)
const isMobile = () => !desktop.matches
function subscribe(notify: () => void) {
  desktop.addEventListener('change', notify)
  return () => desktop.removeEventListener('change', notify)
}

export function useMobileViewport() {
  return useSyncExternalStore(subscribe, isMobile)
}
