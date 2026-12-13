import MusicListSkeleton from '../../shared/components/ui/MusicListSkeleton'
import RequestErrorNotice from '../../shared/components/ui/RequestErrorNotice'
import { useSuccessNotice } from '../../shared/components/ui/useSuccessNotice'
import Button from '../../shared/components/ui/Button'
import { FloatingActionButton, Snackbar } from '@seed-design/react'
import { useMobileViewport } from '../../shared/useMobileViewport'
import { IconPlusLine } from '@karrotmarket/react-monochrome-icon'
import EmptyFeed from './EmptyFeed'
import FeedPetFilter from './FeedPetFilter'
import FeedSortMenu from './FeedSortMenu'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCurrentAnalysisState } from '../analysis/useCurrentAnalysis'
import { useHeaderSession } from '../auth/useHeaderSession'
import { useProfile } from '../profile/useProfile'
import CommunityIcon from './CommunityIcon'
import CommunitySearch from './CommunitySearch'
import PostCard from './PostCard'
import ShareComposer from './ShareComposer'
import { getPet, HOT_GUIDE, type CommunityTrack, type CommunityPost, type Pet } from './model'
import { usePosts, usePostMutations, visiblePosts } from './usePosts'
import { useFeedToolbar } from './useFeedToolbar'
import { useFeedReturn } from './useFeedReturn'
import { useFeedParams, type PetFilter } from './useFeedParams'
import CommunityFrame from './CommunityFrame'
import CommunityLoginDialog from './CommunityLoginDialog'

function CommunitySidebar({ pet, hasAnalysis }: { pet?: Pet; hasAnalysis: boolean }) {
  return <aside className="community-sidebar" data-personal-pet={pet ? '' : undefined} aria-label="음악 취향 안내">
    <section className="community-petcard">
      {pet ? <>
        <div className="community-petportrait" style={{ backgroundColor: pet.color }}><img src={pet.thumbUrl} alt={pet.name} /></div>
        <span className="community-petcontext">나의 음악 펫</span>
        <h2>{pet.name}</h2>
      </> : <>
        <div className="community-unmatched"><CommunityIcon name="sparkles" /></div>
        <h2>내 음악 펫은?</h2>
        <p>분석을 통해 나와 닮은<br />음악 취향을 만나보세요.</p>
      </>}
      <Link to={hasAnalysis ? '/result' : '/analyze'} className="community-petlink">
        {hasAnalysis ? '내 취향 보기' : '내 음악 취향 분석하기'}<CommunityIcon name="arrow" />
      </Link>
    </section>
  </aside>
}

function FeedMore({ feed }: { feed: ReturnType<typeof usePosts> }) {
  const target = useRef<HTMLDivElement>(null)
  const { fetchNextPage, isFetching, isError, isPlaceholderData } = feed
  useEffect(() => {
    if (isFetching || isError || isPlaceholderData || !target.current || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void fetchNextPage({ cancelRefetch: false })
    }, { rootMargin: '0px 0px 320px' })
    observer.observe(target.current)
    return () => observer.disconnect()
  }, [fetchNextPage, isFetching, isError, isPlaceholderData])

  if (feed.isFetchNextPageError) return <RequestErrorNotice error={feed.error}
    retry={{ refetch: fetchNextPage, isFetching }}>다음 음악을 불러오지 못했어요.</RequestErrorNotice>
  return <div ref={target}>
    <Button loading={feed.isFetchingNextPage} disabled={isFetching || isPlaceholderData}
      onClick={() => void fetchNextPage({ cancelRefetch: false })}>음악 더 보기</Button>
  </div>
}

interface ContentProps {
  profile: ReturnType<typeof useProfile>
}

function CommunityContent({ profile }: ContentProps) {
  const mobileFeed = useMobileViewport()
  const toolbarRef = useFeedToolbar()
  const filtersStart = useRef<HTMLDivElement>(null)
  const { signedIn } = profile
  const pet = getPet(profile.petSlug)
  const canFilter = signedIn && !!pet
  const { analysis, pending: analysisPending, failed: analysisFailed } = useCurrentAnalysisState()
  const { member } = useHeaderSession()
  const composerTriggerRef = useRef<HTMLButtonElement>(null)
  const params = useFeedParams({ canFilter, owner: signedIn ? profile.owner : null })
  const { requestedPet, filter, sort, query, view, search, setSort } = params
  // 이전에 로그인한 탭만 세션 복원을 기다린다. 그 외에는 배너가 뒤늦게 피드를 밀어내지 않게 한다.
  const showAnalysisBanner = view === 'discover' && !pet && !analysis && !analysisFailed && (!analysisPending || member !== true)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [composer, setComposer] = useState<{ key: number, open: boolean, post?: CommunityPost } | null>(null)
  const [loginOpen, setLoginOpen] = useState(false)
  const notifySuccess = useSuccessNotice()
  const navigate = useNavigate()

  const feed = usePosts({ view, filter, requestedPet: requestedPet?.slug, myPet: pet?.slug, sort, query })
  const posts = useMemo(() => visiblePosts(feed.data), [feed.data])
  const feedReturn = useFeedReturn(!feed.isPlaceholderData && posts.length > 0)
  const empty = !feed.isPending && !feed.isError && posts.length === 0
  const { save, remove } = usePostMutations()

  const setFilter = (value: PetFilter) => {
    const start = filtersStart.current?.getBoundingClientRect().top
    const bar = toolbarRef.current?.getBoundingClientRect().top
    if (start !== undefined && bar !== undefined && start < bar) {
      window.scrollBy({ top: start - bar, behavior: 'instant' })
    }
    params.setFilter(value)
  }

  const clearSearch = () => {
    search.onSearch('')
    searchInputRef.current?.focus()
  }

  const openComposer = () => {
    if (!signedIn) { setLoginOpen(true); return }
    setComposer(current => ({ key: (current?.key ?? 0) + 1, open: true }))
  }

  const composerProps = {
    ref: composerTriggerRef,
    onClick: openComposer,
    'aria-label': '오늘의 한 곡 올리기',
    'aria-haspopup': 'dialog' as const,
    'aria-expanded': !!composer?.open || loginOpen,
  }

  const closeComposer = () => {
    // Keep the controlled root mounted so SEED can finish exit and restore focus.
    setComposer(current => current && { ...current, open: false })
  }

  const publish = async (track: CommunityTrack, caption: string, tags: string[]) => {
    if (!signedIn) { setLoginOpen(true); return }
    await save.mutateAsync({ id: composer?.post?.id, trackUri: track.uri, caption, tags })
    closeComposer()
    if (composer?.post) {
      setFilter('all')
    } else {
      navigate('/community', { replace: true, state: null })
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    notifySuccess(composer?.post ? '글을 수정했어요' : '오늘의 한 곡을 공유했어요')
  }

  const deletePost = async (id: string) => {
    if (remove.isPending) return
    await remove.mutateAsync(id)
    notifySuccess('공유한 글을 삭제했어요')
    composerTriggerRef.current?.focus()
  }

  return (
    <CommunityFrame view={view} sidebar={<CommunitySidebar pet={pet} hasAnalysis={!!analysis} />} overlays={<>
      {mobileFeed && <Snackbar.AvoidOverlap><div className="community-compose-fab">
        <FloatingActionButton.Root {...composerProps} extended>
          <FloatingActionButton.Icon svg={<IconPlusLine />} /><FloatingActionButton.Label>한 곡 올리기</FloatingActionButton.Label>
        </FloatingActionButton.Root>
      </div></Snackbar.AvoidOverlap>}
      {composer && <ShareComposer key={composer.key} open={composer.open} initialPost={composer.post} authorName={profile.name} pet={getPet(profile.avatarSlug)} onClose={closeComposer} onPublish={publish} onExitComplete={() => composerTriggerRef.current?.focus()} />}
      <CommunityLoginDialog open={loginOpen} onOpenChange={setLoginOpen} />
    </>}>
      {showAnalysisBanner && <Link className="community-analyze-banner" to="/analyze">
        <span className="community-analyze-icon" aria-hidden="true"><CommunityIcon name="sparkles" /></span>
        <span className="community-analyze-copy"><strong>내 음악 펫은?</strong><span>청취 기록으로 나와 닮은 펫을 찾아보세요.</span></span>
        <span className="community-analyze-action">분석하기<CommunityIcon name="arrow" /></span>
      </Link>}
      <div ref={filtersStart} aria-hidden="true" />
      <div className="community-filterbar" ref={toolbarRef}>
        <FeedPetFilter mobile={mobileFeed} signedIn={signedIn} canFilter={canFilter}
          requestedPetName={requestedPet?.name} value={filter} onChange={setFilter} />
        <FeedSortMenu value={sort} onChange={setSort} />
        <CommunitySearch inputRef={searchInputRef} {...search} />
        {!mobileFeed && <Button {...composerProps} className="community-compose-tool" variant="brandSolid">한 곡 올리기</Button>}
      </div>
      {query && <div className={empty && sort === 'popular' ? 'sr-only' : 'community-search-summary'} role="status">
        <span>‘{query}’ 검색 결과{empty && ' 0건'}</span>
        {!empty && <Button size="small" variant="ghost" onClick={clearSearch}>검색 초기화</Button>}
      </div>}
      {filter !== 'all' && requestedPet && <p className="community-filterhint">{filter === 'same' ? `${requestedPet.name}와 같은 펫을 가진 사람들의 음악이에요.` : `${requestedPet.name}와 다른 펫의 음악을 만나보세요.`}</p>}
      {sort === 'popular' && posts.length > 0 && <p className="community-filterhint">{HOT_GUIDE} 최근 선정된 글부터 보여드려요.</p>}
      {feed.isPending && <MusicListSkeleton label="음악을 불러오고 있어요." />}
      {feed.isError && !feed.isFetchNextPageError && <RequestErrorNotice error={feed.error} retry={feed}>글 목록을 불러오지 못했어요.</RequestErrorNotice>}
      <div className="community-posts" {...feedReturn}>
        {posts.map((post) => <PostCard key={post.id} post={post} linkCaption={mobileFeed} placeholder={feed.isPlaceholderData}
          onRequireLogin={() => setLoginOpen(true)}
          onEdit={() => { if (post.own) setComposer(current => ({ key: (current?.key ?? 0) + 1, open: true, post })) }}
          deleting={remove.isPending && remove.variables === post.id}
          onDelete={() => deletePost(post.id)} />)}
        {empty && <EmptyFeed params={params} clearSearch={clearSearch} clearFilter={() => setFilter('all')}
          composeAction={!mobileFeed && <Button onClick={openComposer}>{signedIn ? '한 곡 올리기' : '로그인하고 한 곡 올리기'}</Button>} />}
      </div>
      {feed.hasNextPage && <FeedMore feed={feed} />}
    </CommunityFrame>
  )
}

function CommunityPage() {
  const profile = useProfile()
  return <CommunityContent key={profile.owner} profile={profile} />
}

export default CommunityPage
