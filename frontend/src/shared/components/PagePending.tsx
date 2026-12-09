import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AppHeader from './AppHeader'
import MusicListSkeleton from './ui/MusicListSkeleton'
import PersonalLayout from '../../features/mypage/PersonalLayout'
import ResultLayout from '../../features/result/ResultLayout'
import ResultSkeleton from '../../features/result/ResultSkeleton'
import ProfileSkeleton from '../../features/mypage/ProfileSkeleton'
import MyPageFrame from '../../features/mypage/MyPageFrame'
import CommunityFrame from '../../features/community/CommunityFrame'

// Public structure only: protected page modules and their queries stay unmounted.
export default function PagePending({ label = '화면을 불러오고 있어요.', children }: { label?: string; children?: ReactNode }) {
  const { pathname, search } = useLocation()
  const content = children ?? <MusicListSkeleton compact label={label} quiet />
  if (pathname === '/result') return <ResultLayout pending>{children ?? <ResultSkeleton label={label} />}</ResultLayout>
  if (pathname === '/history') return <PersonalLayout pending taste title="분석 기록" description="최근 10번의 분석까지 보관해요.">{content}</PersonalLayout>
  if (pathname.startsWith('/history/')) return <PersonalLayout pending taste title="지난 분석 결과" description="그날의 음악 취향을 다시 만나보세요.">{content}</PersonalLayout>
  if (pathname === '/pets') return <PersonalLayout pending taste title="만난 펫" description="음악 취향을 분석하며 만난 펫들이에요.">{content}</PersonalLayout>
  if (pathname === '/notifications') return <PersonalLayout pending title="알림" description="내 글과 댓글에 달린 반응을 모아 봐요.">{content}</PersonalLayout>
  if (pathname === '/library') return <PersonalLayout pending title="음악 저장 안내" description="음악 보관함은 더 이상 제공하지 않아요.">{content}</PersonalLayout>
  if (pathname === '/mypage') return <MyPageFrame pending>
    {children ?? <div className="mypage-layout">
      <section className="mypage-profile-card" aria-label="내 프로필"><ProfileSkeleton label={label} quiet /></section>
      <section className="mypage-recent" aria-label="최근 내 글">
        <div className="mypage-recent-heading"><h2>최근 내 글</h2></div>
        <MusicListSkeleton compact quiet label="내 글을 불러오고 있어요." />
      </section>
    </div>}
  </MyPageFrame>
  if (pathname === '/community') {
    return <CommunityFrame pending view={new URLSearchParams(search).get('view') === 'mine' ? 'mine' : 'discover'}>{content}</CommunityFrame>
  }
  if (pathname.startsWith('/community/posts/')) return <div className="personal-page community-page"><AppHeader pending /><main className="personal-main">
    <Link className="personal-back" to="/community">← 커뮤니티</Link><h1>음악 이야기</h1>{content}
  </main></div>
  return <div className="personal-page"><AppHeader pending /><main className="personal-main">{content}</main></div>
}
