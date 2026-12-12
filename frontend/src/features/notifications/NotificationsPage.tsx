import { Link } from 'react-router-dom'
import { Avatar, List as SeedList, NotificationBadge } from '@seed-design/react'
import { IconMusicalnoteDoubleLine } from '@karrotmarket/react-monochrome-icon'
import { ResultSection } from 'seed-design/ui/result-section'
import PersonalLayout from '../mypage/PersonalLayout'
import Button from '../../shared/components/ui/Button'
import MusicListSkeleton from '../../shared/components/ui/MusicListSkeleton'
import RequestErrorNotice from '../../shared/components/ui/RequestErrorNotice'
import { getPet } from '../community/model'
import { useNotifications, useReadNotification } from './useNotifications'
import { activityTime, exactTime } from '../../shared/dates'

const messages = { LIKE: '님이 내 글에 공감했어요.', COMMENT: '님이 내 글에 댓글을 남겼어요.', REPLY: '님이 내 댓글에 답글을 남겼어요.' }

export default function NotificationsPage() {
  const feed = useNotifications()
  const read = useReadNotification()
  const items = feed.data?.pages.flatMap(page => page.items) ?? []
  const count = feed.data?.pages[0]?.unreadCount
  return <PersonalLayout title="알림" description="내 글과 댓글에 달린 반응을 모아 봐요.">
    <div className="notification-toolbar">
      <p>{count === undefined ? '알림을 확인하고 있어요.' : '읽지 않은 알림 ' + count + '개'}</p>
      <Button size="small" variant="ghost" disabled={!count || read.isPending} loading={read.isPending && read.variables === null} onClick={() => read.mutate(null)}>모두 읽음</Button>
    </div>
    {feed.isPending && <MusicListSkeleton label="알림을 불러오고 있어요." />}
    {feed.isError && <RequestErrorNotice error={feed.error} retry={feed}>알림을 불러오지 못했어요.</RequestErrorNotice>}
    {read.isError && <RequestErrorNotice error={read.error}>읽음으로 표시하지 못했어요. 다시 시도해주세요.</RequestErrorNotice>}
    {!feed.isPending && !feed.isError && !items.length && <ResultSection size="medium" title="새로운 알림이 없어요" description="내 글의 댓글과 공감, 내 댓글의 답글이 여기에 모여요." actions={<Button asChild><Link to="/community">커뮤니티 둘러보기</Link></Button>} />}
    {/* SEED List rows: the router Link is the row's clickable content (List.Content asChild), so the whole row opens the post.
        Unread rows use List's highlight and a dot; opening one marks it read, so rows need no per-item buttons. */}
    <SeedList.Root className="notification-list">{items.map(item => {
      const pet = getPet(item.avatarSlug)
      return <SeedList.Item className="notification-card" data-unread={!item.read} key={item.id} alignItems="flex-start" highlighted={!item.read}>
        <SeedList.Prefix>
          <Avatar.Root size="48" style={{ backgroundColor: pet?.color }}>{pet && <Avatar.Image src={pet.thumbUrl} alt="" />}<Avatar.Fallback>{item.actor.slice(0, 1)}</Avatar.Fallback></Avatar.Root>
        </SeedList.Prefix>
        <SeedList.Content asChild>
          <Link className="notification-link" to={'/community/posts/' + item.postId + '?comments=1' + (item.commentId ? '&comment=' + encodeURIComponent(item.commentId) : '')} onClick={() => { if (!item.read) read.mutate(item.id) }}>
            <SeedList.Title><strong>{item.actor}</strong>{messages[item.kind]}</SeedList.Title>
            {item.commentPreview && <SeedList.Detail className="notification-comment-preview">{item.commentPreview}</SeedList.Detail>}
            <SeedList.Detail className="notification-meta">
              {item.postPreview && <span className="notification-post-preview"><IconMusicalnoteDoubleLine size={12} aria-hidden="true" />{item.postPreview}</span>}
              <time dateTime={item.createdAt} title={exactTime(item.createdAt)}>{activityTime(item.createdAt)}</time>
            </SeedList.Detail>
            {!item.read && <span className="sr-only">읽지 않음</span>}
          </Link>
        </SeedList.Content>
        {!item.read && <SeedList.Suffix><NotificationBadge size="small" className="notification-dot-unread" aria-hidden="true" /></SeedList.Suffix>}
      </SeedList.Item>
    })}</SeedList.Root>
    {feed.hasNextPage && <Button disabled={feed.isFetchingNextPage} loading={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>알림 더 보기</Button>}
  </PersonalLayout>
}
