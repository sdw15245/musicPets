import { create } from 'zustand'
import { localUserId, useAuthStore } from './useAuthStore'

// These tab-local hints select placeholders only. They never establish a session.
const lifetime = 30 * 60_000
type HeaderHint = { member: boolean }
type HomeHint = { kind: 'guest'; userId: null } | { kind: 'empty' | 'result'; userId: string }

function createViewHint<T extends object>(key: string, decode: (raw: Record<string, unknown>) => T | null) {
  type Saved = T & { savedAt: number }
  function read(): Saved | null {
    try {
      const raw = JSON.parse(sessionStorage.getItem(key) ?? 'null')
      if (!raw || typeof raw !== 'object' || typeof raw.savedAt !== 'number') return null
      const age = Date.now() - raw.savedAt
      if (age < 0 || age >= lifetime) return null
      const hint = decode(raw)
      return hint && { ...hint, savedAt: raw.savedAt }
    } catch { return null }
  }

  const useHint = create<Saved | null>(() => read())
  let timer: number | undefined
  function scheduleExpiry(hint: Saved | null) {
    window.clearTimeout(timer)
    if (hint) timer = window.setTimeout(() => save(null), hint.savedAt + lifetime - Date.now())
  }
  function save(value: T | null) {
    const hint = value && { ...value, savedAt: Date.now() }
    scheduleExpiry(hint)
    useHint.setState(hint, true)
    try {
      if (hint) sessionStorage.setItem(key, JSON.stringify(hint))
      else sessionStorage.removeItem(key)
    } catch { /* Storage is optional. */ }
  }
  scheduleExpiry(useHint.getState())
  if (import.meta.hot) import.meta.hot.dispose(() => window.clearTimeout(timer))
  return { useHint, save }
}

const header = createViewHint<HeaderHint>('musicpets-header-view-v1', ({ member }) =>
  typeof member === 'boolean' ? { member } : null)
const home = createViewHint<HomeHint>('musicpets-home-view-v1', ({ kind, userId }) => {
  if (kind === 'guest' && userId === null) return { kind, userId }
  if ((kind === 'empty' || kind === 'result') && typeof userId === 'string' && /^\d+$/.test(userId)) return { kind, userId }
  return null
})

export const useHeaderHint = header.useHint
export const useLandingView = home.useHint
export const saveLandingView = home.save

// Invalidate both even when the account changes away from the landing page.
const unsubscribe = useAuthStore.subscribe(({ status, accessToken }) => {
  if (status === 'loading') return
  if (status === 'error') {
    header.save(null)
    home.save(null)
    return
  }
  header.save({ member: !!accessToken })
  if (!accessToken) home.save({ kind: 'guest', userId: null })
  else {
    const view = useLandingView.getState()
    if (view && (view.kind === 'guest' || view.userId !== localUserId(accessToken))) home.save(null)
  }
})

if (import.meta.hot) import.meta.hot.dispose(unsubscribe)
