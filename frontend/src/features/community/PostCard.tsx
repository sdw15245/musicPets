import Button from '../../shared/components/ui/Button'
import { Avatar, ReactionButton, Icon } from '@seed-design/react'
import { Badge } from 'seed-design/ui/badge'
import CommunityIcon from './CommunityIcon'
import PostTrack from './PostTrack'
import { getPet, type CommunityPost } from './model'
import { useId, useState } from 'react'
import PostComments from './PostComments'
import CopyPostLink from './CopyPostLink'
import DeleteConfirmDialog from '../../shared/components/ui/DeleteConfirmDialog'
import { Link } from 'react-router-dom'
import { activityTime, exactTime } from '../../shared/dates'
import RequestErrorNotice from '../../shared/components/ui/RequestErrorNotice'
import { usePostLike } from './usePosts'

interface PostCardProps {
  post: CommunityPost
  linkCaption?: boolean
  placeholder: boolean
  onDelete: () => Promise<void>
  onEdit: () => void
  onRequireLogin: () => void
  deleting?: boolean
  initialCommentsOpen?: boolean
  focusCommentId?: string
  /** Detail page only: the feed already links each post, so it stays without a copy action. */
  copyLink?: boolean
}

function PostCard({ post, linkCaption, placeholder, onDelete, onEdit, onRequireLogin, deleting, initialCommentsOpen = false, focusCommentId, copyLink = false }: PostCardProps) {
  const like = usePostLike(post, placeholder, onRequireLogin)
  const commentsId = useId()
  const [commentsOpen, setCommentsOpen] = useState(initialCommentsOpen)
  const [commentsOpened, setCommentsOpened] = useState(initialCommentsOpen)
  const [likeFeedback, setLikeFeedback] = useState(0)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [deleteCause, setDeleteCause] = useState<unknown>(null)
  const postPath = `/community/posts/${encodeURIComponent(post.id)}`
  const avatar = getPet(post.avatarSlug)
  const likeCount = post.likes
  const dateLabel = post.createdAt ? activityTime(post.createdAt) : '오늘의 추천 · 샘플'
  const authorAvatar = <Avatar.Root size="48" style={{ backgroundColor: avatar?.color }} aria-hidden="true">
    {avatar && <Avatar.Image src={avatar.thumbUrl} alt="" />}
    <Avatar.Fallback>{post.author.slice(0, 1)}</Avatar.Fallback>
  </Avatar.Root>

  return (
    <article className={`community-post${post.own ? ' post-own' : ''}`} aria-label={`${post.author}의 음악 공유`}>
      <header className="post-header">
        {post.own ? <Link to="/mypage" className="community-avatar-link" aria-label="내 프로필 사진 — 내 프로필">{authorAvatar}</Link> : authorAvatar}
        <div className="post-byline">
          <div>
            {post.own ? <Link to="/mypage" className="community-author-link" aria-label={`${post.author} — 내 프로필`}><strong>{post.author}</strong></Link> : <strong>{post.author}</strong>}
            {post.own && <Badge size="medium" tone="neutral" variant="weak">나</Badge>}
          </div>
          <Link to={postPath} className="post-time" aria-label="글 보기" title={`${post.createdAt ? exactTime(post.createdAt) : dateLabel} · 글 보기`}>{dateLabel}</Link>
        </div>
        {post.own && (
          <div className="post-owner-actions"><Button variant="ghost" size="small" onClick={onEdit}>수정</Button>
          <Button variant="ghost" size="small" layout="iconOnly" aria-label="내 글 삭제" aria-haspopup="dialog" onClick={() => { setDeleteError(''); setConfirmDelete(true) }}>
            <Icon svg={<CommunityIcon name="trash" />} />
          </Button></div>
        )}
      </header>
      {post.own && <DeleteConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete}
        title="게시글을 삭제할까요?" description="댓글도 함께 삭제되고, 되돌릴 수 없어요."
        busy={deleting} error={deleteError} cause={deleteCause} onConfirm={async () => {
          if (deleting) return
          setDeleteError('')
          try { await onDelete(); setConfirmDelete(false) }
          catch (cause) { setDeleteCause(cause); setDeleteError('글을 삭제하지 못했어요. 잠시 후 다시 시도해주세요.') }
        }} />}
      <div className="post-body">
        {/* One song and one sentence: the sentence is the person, the song is what they share. */}
        <div className="post-story">
          <p className="post-caption">{linkCaption ? <Link to={postPath} className="post-caption-link">{post.caption}</Link> : post.caption}</p>
          <div className="post-tags">{post.tags.map(tag => <span className="post-tag" key={tag}>#{tag}</span>)}</div>
        </div>
        <PostTrack track={post.track} />
      </div>
      <footer className="post-actions">
        <ReactionButton aria-label={`공감 ${likeCount}`} pressed={like.liked} loading={like.pending} disabled={like.pending}
          onPressedChange={() => like.toggle(() => setLikeFeedback(value => value + 1))}>
          <span key={`icon-${likeFeedback}`} className={`post-reaction-icon${likeFeedback ? ' post-reaction-confirmed' : ''}`}><Icon svg={<CommunityIcon name={like.liked ? 'heartFilled' : 'heart'} />} /></span>
          <span>공감 <span key={`count-${likeFeedback}`} className={likeFeedback ? 'post-count-confirmed' : undefined}>{likeCount}</span></span>
        </ReactionButton>
        <Button variant="ghost" size="small" aria-expanded={commentsOpen} aria-controls={commentsOpened ? commentsId : undefined} onClick={() => { setCommentsOpened(true); setCommentsOpen(!commentsOpen) }}>댓글 {post.commentCount}개</Button>
        {copyLink && <CopyPostLink path={postPath} trackName={post.track.name} />}
      </footer>
      {like.error && <RequestErrorNotice error={like.error}>공감을 반영하지 못했어요. 잠시 후 다시 눌러주세요.</RequestErrorNotice>}
      {commentsOpened && <div hidden={!commentsOpen}><PostComments id={commentsId} postId={post.id} focusCommentId={focusCommentId} onRequireLogin={onRequireLogin} /></div>}
    </article>
  )
}

export default PostCard
