import { Icon, NotificationBadge, NotificationBadgePositioner, Skeleton, Snackbar } from '@seed-design/react'
import { useMobileViewport } from '../useMobileViewport'
import { lazy, Suspense, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  IconArrowLeftLine, IconBellLine, IconHouseFill, IconMusicalnoteDoubleFill, IconPeople3Fill, IconPersonFill, IconPersonLine,
} from '@karrotmarket/react-monochrome-icon'
import BrandLogo from './BrandLogo'
import Button from './ui/Button'
import { loadResultPage } from '../../routeModules'
import { useHeaderSession } from '../../features/auth/useHeaderSession'
import { useUnreadCount } from '../../features/notifications/useNotifications'
import './app-header.css'

const prefetchResult = () => { void loadResultPage() }
// SEED Bottom Navigation: every tab uses the Fill icon; the selected one is told apart by colour tone, not by style.
const mobileTabs = [
  { to: '/', label: '홈', icon: IconHouseFill },
  { to: '/result', label: '내 취향', icon: IconMusicalnoteDoubleFill },
  { to: '/community', label: '커뮤니티', icon: IconPeople3Fill },
  { to: '/mypage', label: '마이', icon: IconPersonFill },
]

function MobileTabs({ active }: { active: string }) {
  return <Snackbar.AvoidOverlap><nav className="mobile-tabs" aria-label="메인 메뉴">
    {mobileTabs.map(tab => {
      const current = active === tab.to
      const Glyph = tab.icon
      return <Link key={tab.to} to={tab.to} aria-current={current ? 'page' : undefined}
        onClick={current ? () => window.scrollTo({ top: 0, behavior: 'instant' }) : undefined}
        onFocus={tab.to === '/result' ? prefetchResult : undefined}
        onPointerDown={tab.to === '/result' ? prefetchResult : undefined}>
        <Glyph size={24} aria-hidden="true" />{tab.label}
      </Link>
    })}
  </nav></Snackbar.AvoidOverlap>
}

// The account menu (and its popover machinery) is only for members, so it loads when a member is shown.
const ProfileMenu = lazy(() => import('../../features/auth/ProfileMenu'))
const profilePending = <Button variant="ghost" size="medium" layout="iconOnly" color="fg.neutralMuted" aria-label="프로필" disabled><Icon size="x7" svg={<IconPersonLine />} /></Button>

function DetailBack({ list }: { list: string }) {
  const navigate = useNavigate()
  return <Button className="mobile-detail-back" variant="ghost" layout="iconOnly" aria-label="뒤로 가기" onClick={() => {
    // A direct visit has no previous entry in BrowserRouter's history.
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate(list, { replace: true })
  }}><Icon svg={<IconArrowLeftLine />} aria-hidden="true" /></Button>
}

export default function AppHeader({ children, pending = false }: { children?: ReactNode; pending?: boolean }) {
  const { signedIn, restoring, member } = useHeaderSession()
  const { pathname, search } = useLocation()
  const unread = useUnreadCount(!pending)
  const tasteActive = ['/result', '/history', '/pets'].some(path => pathname === path || pathname.startsWith(path + '/'))
  const mobile = useMobileViewport()
  const activeTab = tasteActive ? '/result' : pathname.startsWith('/community/') ? '/community' : pathname
  const detailList = pathname.startsWith('/community/posts/') ? '/community' : pathname.startsWith('/history/') ? '/history' : null
  const header = <header className="app-header-surface">
    <div className="site-header app-header">
      {mobile && detailList && <DetailBack list={detailList} />}
      <BrandLogo />
      {!mobile && <nav aria-label="메인 메뉴">
        {/* Outside the landing's own section links, everyone gets the same menu; guests reach sign-in through it. */}
        {member || !children ? <Link className="site-nav-link" to="/result" aria-current={tasteActive ? 'page' : undefined} onPointerEnter={prefetchResult} onFocus={prefetchResult}>내 취향</Link> : member === null ? <span className="header-nav-placeholder" aria-hidden="true"><Skeleton radius="8" width="176px" height="lineHeight.t5" /></span> : children}
        <NavLink className="site-nav-link" to="/community">커뮤니티</NavLink>
      </nav>}
      <div className="app-header-account">
        {member === null ? <Skeleton aria-hidden="true" radius="8" width={mobile ? '40px' : '88px'} height="40px" /> : member && (pending || restoring) ? <>
          <Button variant="ghost" size="medium" layout="iconOnly" aria-label="알림" disabled><Icon size="x6" svg={<IconBellLine />} /></Button>
          {!mobile && profilePending}
        </> : signedIn ? <>
          <Button asChild variant="ghost" size="medium" layout="iconOnly" aria-label={unread.data ? `알림, 읽지 않은 알림 ${unread.data}개` : '알림'}>
            <Link to="/notifications" aria-label={unread.data ? `알림, 읽지 않은 알림 ${unread.data}개` : '알림'} aria-current={pathname === '/notifications' ? 'page' : undefined}>
              <span className="notification-icon" aria-hidden="true">
                <Icon size="x6" svg={<IconBellLine />} />
                {!!unread.data && <NotificationBadgePositioner size="small" attach="icon">
                  <NotificationBadge className="notification-dot" />
                </NotificationBadgePositioner>}
              </span>
            </Link>
          </Button>
          {/* Phones reach the profile and log-out through the 마이 tab, so the header keeps only notifications. */}
          {!mobile && <Suspense fallback={<div className="landing-nav-account">{profilePending}</div>}><ProfileMenu /></Suspense>}
        </> : pathname !== '/login' && <Button asChild variant="neutralWeak" size="medium"><Link to={pathname === '/' ? '/login' : '/login?next=' + encodeURIComponent(pathname + search)}>로그인</Link></Button>}
      </div>
    </div>
  </header>
  // Keep fixed tabs outside the sticky header and its backdrop filter.
  return <>
    {header}
    {/* SEED Bottom Navigation belongs to root screens: detail screens have their own back button instead. */}
    {mobile && pathname !== '/login' && !detailList && <MobileTabs active={activeTab} />}
  </>
}
