import { useAuthStore } from './useAuthStore'
import { useHeaderHint } from './viewHints'

export function useHeaderSession() {
  const signedIn = useAuthStore(state => !!state.accessToken)
  const restoring = useAuthStore(state => state.status === 'loading')
  const hint = useHeaderHint()
  return { signedIn, restoring, member: restoring ? hint?.member ?? null : signedIn }
}
