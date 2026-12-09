export const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

export function prefersReducedMotion() {
  return window.matchMedia(reducedMotionQuery).matches
}

/** Smooth scrolling unless the user asked for less motion. */
export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? 'instant' : 'smooth'
}

/** Resolves when the element's running animations (an opening or closing transition) have finished or been cancelled. */
export function animationsSettled(element: Element | null | undefined) {
  return Promise.all((element?.getAnimations() ?? []).map(animation => animation.finished.catch(() => {}))).then(() => {})
}

/**
 * On the next frame, waits for the element's animations and then runs `callback`. Returns a cleanup for effects.
 * `element` is read on that frame, so a closing popup is found even when its ref changes in the same render.
 */
export function afterAnimations(element: () => Element | null | undefined, callback: () => void) {
  let cancelled = false
  const frame = requestAnimationFrame(async () => {
    await animationsSettled(element())
    if (!cancelled) callback()
  })
  return () => { cancelled = true; cancelAnimationFrame(frame) }
}
