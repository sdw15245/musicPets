import { useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ResultSection } from 'seed-design/ui/result-section'
import AppHeader from '../../shared/components/AppHeader'
import Button from '../../shared/components/ui/Button'
import MusicListSkeleton from '../../shared/components/ui/MusicListSkeleton'
import RequestErrorNotice from '../../shared/components/ui/RequestErrorNotice'
import { ApiError } from '../../shared/api/error'
import { useProfile } from '../profile/useProfile'
import { usePost, usePostMutations } from './usePosts'
import { getPet } from './model'
import PostCard from './PostCard'
import CommunityLoginDialog from './CommunityLoginDialog'
import ShareComposer from './ShareComposer'
import '../mypage/personal.css'

export default function PostDetailPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const commentParam = params.get('comment')
  const focusCommentId = commentParam && /^\d+$/.test(commentParam) ? commentParam : undefined
  const profile = useProfile()
  const navigate = useNavigate()
  const [editing, setEditing] = useState<{ open: boolean } | null>(null)
  const editTrigger = useRef<HTMLElement | null>(null)
  const mutations = usePostMutations()
  const query = usePost(id)
  const missing = !/^\d+$/.test(id) || (query.error instanceof ApiError && query.error.status === 404)
  const post = query.data
  const [loginOpen, setLoginOpen] = useState(false)
  const login = () => setLoginOpen(true)
  // A post's own page is where the conversation is, so its comments start open (a shared link lands on them too).
  return <div className="personal-page community-page">
    <AppHeader />
    <CommunityLoginDialog open={loginOpen} onOpenChange={setLoginOpen} />
    <main className="personal-main">
      <Link className="personal-back" to="/community">← 커뮤니티</Link><h1>음악 이야기</h1>
      {missing ? <ResultSection size="medium" title="글을 찾을 수 없어요" description="삭제된 글일 수 있어요. 다른 음악 이야기를 둘러보세요." actions={<Button asChild><Link to="/community">커뮤니티로 가기</Link></Button>} /> :
        query.isPending ? <MusicListSkeleton label="글을 불러오고 있어요." /> :
        query.isError && <RequestErrorNotice error={query.error} retry={query}>글을 불러오지 못했어요.</RequestErrorNotice>}
      {mutations.like.isError && <RequestErrorNotice error={mutations.like.error}>공감을 반영하지 못했어요.</RequestErrorNotice>}
      {post && <PostCard key={`${post.id}:${focusCommentId ?? ''}`} post={post} liked={post.liked} copyLink initialCommentsOpen focusCommentId={focusCommentId}
        onRequireLogin={login} onLike={() => { if (!profile.signedIn) { login(); return } return mutations.likePost({ id, liked: !post.liked }) }}
        liking={mutations.pendingLikeIds.has(id) || query.isPlaceholderData} onEdit={() => { editTrigger.current = document.activeElement as HTMLElement; setEditing({ open: true }) }} deleting={mutations.remove.isPending}
        onDelete={async () => { await mutations.remove.mutateAsync(id); navigate('/community', { replace: true }) }} />}
      {post && editing && <ShareComposer open={editing.open} initialPost={post} authorName={profile.name} pet={getPet(profile.avatarSlug)} onClose={() => setEditing({ open: false })}
        onExitComplete={() => { setEditing(null); editTrigger.current?.focus() }}
        onPublish={async (track, caption, tags) => { await mutations.save.mutateAsync({ id, trackUri: track.uri, caption, tags }); setEditing({ open: false }) }} />}
    </main>
  </div>
}
