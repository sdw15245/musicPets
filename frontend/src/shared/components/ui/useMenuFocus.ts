import { useEffect, useRef, useState } from 'react'
import { afterAnimations } from '../../motion'

// Opening focus can still be queued when Escape closes the menu immediately.
export function useMenuFocus() {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const restore = useRef(false)
  useEffect(() => {
    if (open || !restore.current) return
    return afterAnimations(() => contentRef.current, () => {
      if (!restore.current) return
      restore.current = false
      const focused = document.activeElement
      if (!focused || focused === document.body || contentRef.current?.contains(focused)) {
        triggerRef.current?.focus({ preventScroll: true })
      }
    })
  }, [open])
  return { open, triggerRef, contentRef, onOpenChange: (next: boolean, details?: { reason?: string }) => {
    restore.current = !next && details?.reason === 'escapeKeyDown'
    setOpen(next)
  } }
}
