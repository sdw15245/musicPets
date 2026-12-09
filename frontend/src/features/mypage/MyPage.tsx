import { Link } from 'react-router-dom'
import Button from '../../shared/components/ui/Button'
import MyPageFrame from './MyPageFrame'
import './personal.css'
import ProfileEditor from '../profile/ProfileEditor'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Avatar } from '@seed-design/react'
import ProfileSkeleton from './ProfileSkeleton'
import { ResultSection } from 'seed-design/ui/result-section'
import { IconArrowUpRightLine, IconChevronRightLine, IconMusicalnoteDoubleLine } from '@karrotmarket/react-monochrome-icon'
import { useProfile } from '../profile/useProfile'
import { getPet } from '../community/model'
import { usePosts } from '../community/usePosts'
import TrackArtwork from '../community/TrackArtwork'
import SpotifyLogo from '../../shared/components/SpotifyLogo'
import { spotifyUrl } from '../../shared/spotify'
import MusicListSkeleton from '../../shared/components/ui/MusicListSkeleton'
import RequestErrorNotice from '../../shared/components/ui/RequestErrorNotice'
import { activityTime, exactTime } from '../../shared/dates'
import { useSnackbarAdapter } from '@seed-design/react'
import { Snackbar } from 'seed-design/ui/snackbar'
import { useLogout } from '../auth/useAuth'

/** Phones have no header profile menu, so log-out lives with the account it ends. */
function LogoutButton() {
  const logout = useLogout()
  const snackbar = useSnackbarAdapter()
  return <Button className="mypage-logout" size="small" variant="ghost" loading={logout.isPending} disabled={logout.isPending}
    onClick={() => logout.mutate(undefined, { onError: () => snackbar.create({
      render: () => <Snackbar variant="critical" message="로그아웃하지 못했어요. 다시 시도해주세요." />,
    }) })}>로그아웃</Button>
}

function ProfileSummary({ profile }: { profile: ReturnType<typeof useProfile> }) {
  const [editing, setEditing] = useState(false)
  const editorId = useId()
  const editTrigger = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)
  const pet = getPet(profile.petSlug)
  useLayoutEffect(() => {
    if (editing || profile.saving || !restoreFocus.current) return
    restoreFocus.current = false
    editTrigger.current?.focus()
  }, [editing, profile.saving])
  const closeEditor = () => {
    restoreFocus.current = true
    setEditing(false)
  }
  return <>
    <div className="mypage-profile-identity">
      <Avatar.Root size="64">
        {pet && <Avatar.Image src={pet.thumbUrl} alt="분석 펫 프로필 사진" />}
        <Avatar.Fallback>{profile.name.slice(0, 1) || '?'}</Avatar.Fallback>
      </Avatar.Root>
      <div>
        <h2>{profile.name}</h2>
        <p className="mypage-profile-description">{pet ? `나의 펫 · ${pet.name}` : '아직 음악 펫을 만나기 전이에요.'}</p>
      </div>
    </div>
    <div className="mypage-profile-body">
      <Button ref={editTrigger} size="small" variant="neutralOutline" aria-expanded={editing} aria-controls={editing ? editorId : undefined} disabled={profile.saving}
        onClick={() => setEditing(!editing)}>이름 바꾸기</Button>
      {editing && <div id={editorId}><ProfileEditor profile={profile} onClose={closeEditor} /></div>}
      <div className="mypage-connected-account">
        {/* The Spotify ID is a long machine string: one line, full value on hover. */}
        <div><span>연결된 Spotify 계정</span><strong title={profile.spotifyId}>{profile.spotifyId}</strong></div>
        <Button asChild variant="ghost" size="small"><Link to="/login?switchAccount=true">계정 바꾸기</Link></Button>
      </div>
      <LogoutButton />
    </div>
  </>
}

function RecentPosts() {
  const feed = usePosts('mine', 'all', undefined, 'latest', '')
  const posts = feed.data?.pages[0]?.items.slice(0, 3) ?? []
  return <section className="mypage-recent" aria-labelledby="recent-posts-title">
    <div className="mypage-recent-heading">
      <h2 id="recent-posts-title">최근 내 글</h2>
      {/* Navigation reads as a quiet link with a chevron, not as an action button. With no posts it would open an empty list. */}
      {posts.length > 0 && <Link className="mypage-more-link" to="/community?view=mine" aria-label="내 글 전체 보기">전체 보기<IconChevronRightLine size={16} aria-hidden="true" /></Link>}
    </div>
    {feed.isPending && <MusicListSkeleton compact label="내 글을 불러오고 있어요." />}
    {feed.isError && <RequestErrorNotice error={feed.error} retry={feed} retryLabel="내 글 다시 불러오기" retrySize="small">내 글을 불러오지 못했어요.</RequestErrorNotice>}
    {!feed.isPending && !feed.isError && !posts.length && <ResultSection size="medium"
      asset={<IconMusicalnoteDoubleLine size={32} aria-hidden="true" />}
      title="아직 공유한 음악이 없어요" description="좋아하는 한 곡과 짧은 이야기를 남겨보세요."
      actions={<Button asChild variant="brandSolid"><Link to="/community">음악 공유하러 가기</Link></Button>} />}
    <div className="mypage-recent-posts">{posts.map(post => <article className="mypage-post-preview" key={post.id} aria-label={`${post.track.name} 공유글`}>
      <Link className="mypage-track" to={'/community/posts/' + post.id} aria-label={`${post.track.name} 글 보기`}>
        <TrackArtwork track={post.track} />
        <div className="mypage-track-info"><h3>{post.track.name}</h3><span>{post.track.artist}</span><p className="mypage-post-caption">{post.caption}</p></div>
      </Link>
      <div className="mypage-post-meta">
        {post.createdAt && <time dateTime={post.createdAt} title={exactTime(post.createdAt)}>{activityTime(post.createdAt)}</time>}
        <span>공감 {post.likes} · 댓글 {post.commentCount}개</span>
        <a className="mypage-spotify-link" href={spotifyUrl(post.track)} target="_blank" rel="noreferrer" aria-label={`${post.track.name} Spotify에서 듣기`}><SpotifyLogo /><IconArrowUpRightLine size={16} aria-hidden="true" /></a>
      </div>
    </article>)}</div>
  </section>
}

export default function MyPage() {
  const profile = useProfile()
  return <MyPageFrame>
      <div className="mypage-layout">
        <section className="mypage-profile-card" aria-label="내 프로필">
          {profile.loading ? <ProfileSkeleton />
            : profile.error ? <div className="mypage-profile-body"><RequestErrorNotice error={profile.error} retry={{ refetch: profile.reload }}>프로필을 불러오지 못했어요.</RequestErrorNotice></div>
            : <ProfileSummary key={profile.owner} profile={profile} />}
        </section>
        <RecentPosts />
      </div>
  </MyPageFrame>
}
