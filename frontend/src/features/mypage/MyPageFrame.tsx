import type { ReactNode } from 'react'
import AppHeader from '../../shared/components/AppHeader'
import './mypage.css'

/** The my-page shell, shared with the route's loading screen (`PagePending`) so the heading stays put when the page loads. */
export default function MyPageFrame({ pending = false, children }: { pending?: boolean; children: ReactNode }) {
  return <div className="mypage">
    <AppHeader pending={pending} />
    <main className="mypage-overview" aria-labelledby="mypage-title">
      <h1 id="mypage-title">내 프로필</h1>
      {children}
    </main>
  </div>
}
