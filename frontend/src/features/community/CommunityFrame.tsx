import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconArrowLeftLine } from '@karrotmarket/react-monochrome-icon'
import AppHeader from '../../shared/components/AppHeader'
import type { FeedView } from './model'

/**
 * The community page around its feed. The route's loading screen (`PagePending`) draws the same frame, so the heading
 * does not jump when the page module arrives. Keep this file free of feed code: it ships with the first bundle.
 */
export default function CommunityFrame({ view, sidebar, overlays, pending = false, children }: {
  view: FeedView
  /** The pet card; while loading, an empty column holds its place. */
  sidebar?: ReactNode
  /** The phone compose button and dialogs, outside the layout. */
  overlays?: ReactNode
  pending?: boolean
  children: ReactNode
}) {
  return <div className="community-page">
    <AppHeader pending={pending} />
    <div className="community-layout">
      {sidebar ?? <aside className="community-sidebar" aria-hidden="true" />}
      <main className="community-feed">
        {view !== 'discover' && <Link className="community-return-link" to="/mypage"><IconArrowLeftLine size={16} aria-hidden="true" /> 내 프로필</Link>}
        <div className="community-feedheading"><div><h1>{view === 'mine' ? '내 글' : '오늘, 어떤 음악 들었어요?'}</h1></div></div>
        {children}
      </main>
    </div>
    {overlays}
  </div>
}
