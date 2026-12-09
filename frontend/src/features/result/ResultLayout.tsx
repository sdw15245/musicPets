import { lazy, Suspense, type ReactNode } from 'react'
import AppHeader from '../../shared/components/AppHeader'
import { loadTasteNav } from '../../routeModules'

// SEED Tabs would put ~11 kB into the first download through the route's pending shell, so the tabs load with the
// taste pages instead; until then a bar of the same height holds their place.
const TasteNav = lazy(loadTasteNav)

export default function ResultLayout({ children, pending = false, action }: { children: ReactNode; pending?: boolean; action?: ReactNode }) {
  return <div className="result-page"><AppHeader pending={pending} /><main className="result-shell">
    <header className="result-heading"><h1>내 취향</h1>{action}</header>
    <Suspense fallback={<div className="taste-nav taste-nav-pending" aria-hidden="true" />}><TasteNav /></Suspense>
    {children}
  </main></div>
}
