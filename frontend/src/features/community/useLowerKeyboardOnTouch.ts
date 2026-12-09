import { useEffect, type RefObject } from 'react'

interface LowerKeyboardOptions {
  /** Touches inside this element (e.g. the recent-search panel) keep the field focused. */
  keep?: RefObject<HTMLElement | null>
  /** Releases the field's focus; defaults to blurring it. Keep it stable (useCallback). */
  release?: () => void
}

// SEED Search Bar guideline: touching or scrolling the content while searching lowers the phone keyboard, and SEED's
// Search Input leaves that to the screen. A touch scroll starts with a pointerdown too, so one listener covers both.
// Touches on the search field itself (its clear button included) and inside `keep` leave the focus where it is.
// Mouse and pen input are left to the browser: there is no on-screen keyboard to lower.
export function useLowerKeyboardOnTouch(inputRef: RefObject<HTMLInputElement | null>, { keep, release }: LowerKeyboardOptions = {}) {
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const input = inputRef.current
      if (event.pointerType !== 'touch' || !input || document.activeElement !== input) return
      const target = event.target instanceof Node ? event.target : null
      const field = input.closest('[role="search"]') ?? input
      if (target && (field.contains(target) || keep?.current?.contains(target))) return
      if (release) release()
      else input.blur()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [inputRef, keep, release])
}
