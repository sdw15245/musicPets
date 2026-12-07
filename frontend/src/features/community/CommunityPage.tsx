import AppHeader from '../../shared/components/AppHeader'
import { IconArrowLeftLine } from '@karrotmarket/react-monochrome-icon'
import MusicListSkeleton from '../../shared/components/ui/MusicListSkeleton'
import RequestErrorNotice from '../../shared/components/ui/RequestErrorNotice'
import { useSuccessNotice } from '../../shared/components/ui/useSuccessNotice'
import { RadioChipGroup, RadioChip, RadioChipLabel } from '../../shared/components/ui/RadioChip'
import Button from '../../shared/components/ui/Button'
import { AlertDialog, FloatingActionButton, Portal, ResponsivePair } from '@seed-design/react'
import { useMobileViewport } from '../../shared/useMobileViewport'
import { IconPlusLine } from '@karrotmarket/react-monochrome-icon'
import { ResultSection } from 'seed-design/ui/result-section'
import FeedSortMenu, { type FeedSort } from './FeedSortMenu'
import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useCurrentAnalysisState } from '../analysis/useCurrentAnalysis'
import { useAuthStore } from '../auth/useAuthStore'
import { useHeaderSession } from '../auth/useHeaderSession'
import { useProfile } from '../profile/useProfile'
import CommunityIcon from './CommunityIcon'
import CommunitySearch from './CommunitySearch'
import PostCard from './PostCard'
import ShareComposer from './ShareComposer'
import { getPet, type CommunityTrack, type CommunityPost, type FeedView } from './model'
import { usePosts, usePostMutations } from './usePosts'
import { ShareDraftSchema } from './schemas'
import { useFeedToolbar } from './useFeedToolbar'

type PetFilter = 'all' | 'same' | 'other'

interface ContentProps {
  profile: ReturnType<typeof useProfile>
  initialTrack?: CommunityTrack
}

function CommunityContent({ profile, initialTrack }: ContentProps) {
  const mobileFeed = useMobileViewport()
  const toolbarRef = useFeedToolbar()
  const filtersStart = useRef<HTMLDivElement>(null)
  const { signedIn } = profile
  const pet = getPet(profile.petSlug)
  const canFilter = signedIn && !!pet
  const { analysis, pending: analysisPending, failed: analysisFailed } = useCurrentAnalysisState()
  const { member } = useHeaderSession()
  const composerTriggerRef = useRef<HTMLButtonElement>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedPet = canFilter ? getPet(searchParams.get('pet')) : undefined
  const samePetLabel = requestedPet ? `${requestedPet.name}의 음악` : '나와 같은 펫'
  const requestedFilter = searchParams.get('filter')
  const filter: PetFilter = canFilter && (requestedFilter === 'same' || requestedFilter === 'other')
    ? requestedFilter : canFilter && requestedPet && !requestedFilter ? 'same' : 'all'
  const sort: FeedSort = searchParams.get('sort') === 'popular' ? 'popular' : 'latest'
  const query = (searchParams.get('q') ?? '').trim().replace(/^#+/, '').trim().slice(0, 100)
  const [searchDraft, setSearchDraft] = useState({ query, value: query, pending: false })
  // Router transitions can commit after the next keystroke. Keep that draft until
  // our submitted query arrives; later history navigation can still reset it.
  if (searchDraft.pending && searchDraft.query === query) {
    setSearchDraft({ ...searchDraft, pending: false })
  }
  const searchInput = searchDraft.pending || searchDraft.query === query ? searchDraft.value : query
  const searchInputRef = useRef<HTMLInputElement>(null)
  const requestedView = searchParams.get('view')
  const view: FeedView = signedIn && requestedView === 'mine' ? 'mine' : 'discover'
  const [composer, setComposer] = useState<{ key: number, open: boolean, track?: CommunityTrack, post?: CommunityPost } | null>(initialTrack ? { key: 0, open: true, track: initialTrack } : null)
  const [loginOpen, setLoginOpen] = useState(false)
  const notifySuccess = useSuccessNotice()
  const navigate = useNavigate()
  const location = useLocation()

  const feed = usePosts(view, canFilter ? filter : 'all', requestedPet?.slug, sort, query)
  const posts = feed.data?.pages.flatMap(page => page.items) ?? []
  const empty = !feed.isPending && !feed.isError && posts.length === 0
  const { save, remove, like, pendingLikeIds, likePost } = usePostMutations()

  const updateSearch = (value: string) => {
    setSearchDraft({ query: value, value, pending: true })
    setSearchParams(current => {
      const next = new URLSearchParams(current)
      if (value) next.set('q', value)
      else next.delete('q')
      return next
    })
  }

  const setFilter = (value: PetFilter) => {
    const start = filtersStart.current?.getBoundingClientRect().top
    const bar = toolbarRef.current?.getBoundingClientRect().top
    if (start !== undefined && bar !== undefined && start < bar) {
      window.scrollBy({ top: start - bar, behavior: 'instant' })
    }
    setSearchParams(current => {
      const next = new URLSearchParams(current)
      if (value === 'all' && !requestedPet) next.delete('filter')
      else next.set('filter', value)
      return next
    })
  }

  const setSort = (value: FeedSort) => setSearchParams(current => {
    const next = new URLSearchParams(current)
    if (value === 'latest') next.delete('sort')
    else next.set('sort', value)
    return next
  })

  const clearSearch = () => {
    updateSearch('')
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
    // 전달받은 초안은 소비한 뒤 지워 뒤로 가기로 작성창이 다시 열리지 않게 한다.
    if (location.state) navigate(location.pathname + location.search, { replace: true, state: null })
  }

  const publish = async (track: CommunityTrack, caption: string, tags: string[]) => {
    if (!signedIn) { setLoginOpen(true); return }
    await save.mutateAsync({ id: composer?.post?.id, trackUri: track.uri, caption, tags })
    closeComposer()
    if (!composer?.post) {
      navigate('/community', { replace: true, state: null })
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    if (composer?.post) setFilter('all')
    notifySuccess(composer?.post ? '글을 수정했어요.' : '오늘의 한 곡을 공유했어요.')
  }

  const deletePost = async (id: string) => {
    if (remove.isPending) return
    await remove.mutateAsync(id)
    notifySuccess('공유한 글을 삭제했어요.')
    composerTriggerRef.current?.focus()
  }

  return (
    <div className="community-page">
      <AppHeader />

      <div className="community-layout">
        <aside className="community-sidebar" data-personal-pet={pet ? '' : undefined} aria-label="음악 취향 안내">
          <section className="community-petcard">{pet ? <><div className="community-petportrait" style={{ backgroundColor: pet.color }}><img src={pet.thumbUrl} alt={pet.name} /></div><span className="community-petcontext">나의 음악 펫</span><h2>{pet.name}</h2></> : <><div className="community-unmatched"><CommunityIcon name="sparkles" /></div><h2>내 음악 펫은?</h2><p>분석을 통해 나와 닮은<br />음악 취향을 만나보세요.</p></>}
            <Link to={analysis ? '/result' : '/analyze'} className="community-petlink">{analysis ? '내 취향 보기' : '내 음악 취향 분석하기'}<CommunityIcon name="arrow" /></Link>
          </section>
        </aside>

        <main className="community-feed">
          {view !== 'discover' && <Link className="community-return-link" to="/mypage"><IconArrowLeftLine size={16} aria-hidden="true" /> 내 프로필</Link>}
          <div className="community-feedheading"><div><h1>{view === 'mine' ? '내 글' : '오늘, 어떤 음악 들었어요?'}</h1></div>
          </div>
          {/* The sidebar card is hidden on phones; keep the way into analysis visible there. */}
          {/* Unless the tab was signed in, show it at once instead of late, where it pushed the feed down. */}
          {view === 'discover' && !pet && !analysis && !analysisFailed && (!analysisPending || member !== true) && <Link className="community-analyze-banner" to="/analyze">
            <span className="community-analyze-icon" aria-hidden="true"><CommunityIcon name="sparkles" /></span>
            <span className="community-analyze-copy"><strong>내 음악 펫은?</strong><span>청취 기록으로 나와 닮은 펫을 찾아보세요.</span></span>
            <span className="community-analyze-action">분석하기<CommunityIcon name="arrow" /></span>
          </Link>}
          <div ref={filtersStart} aria-hidden="true" />
          <div className="community-filterbar" ref={toolbarRef}>{canFilter ? <RadioChipGroup className="seed-feed-filters" aria-label="취향 필터" value={filter} onValueChange={(value) => setFilter(value as PetFilter)}>
            <RadioChip variant="outlineWeak" value="all" inputProps={{ 'aria-label': '전체 음악' }}><RadioChipLabel>{mobileFeed ? '전체' : '전체 음악'}</RadioChipLabel></RadioChip>
            <RadioChip variant="outlineWeak" value="same" inputProps={{ 'aria-label': samePetLabel }}><RadioChipLabel>{mobileFeed ? requestedPet?.name ?? '같은 펫' : samePetLabel}</RadioChipLabel></RadioChip>
            <RadioChip variant="outlineWeak" value="other"><RadioChipLabel>다른 펫</RadioChipLabel></RadioChip>
          </RadioChipGroup> : (signedIn || !mobileFeed) && <p className="seed-feed-filters community-filter-locked">{signedIn ? '음악 취향을 분석하면 펫별로 음악을 둘러볼 수 있어요.' : '로그인하고 분석하면 펫별로 음악을 둘러볼 수 있어요.'}</p>}
            <FeedSortMenu value={sort} onChange={setSort} />
              <CommunitySearch owner={signedIn ? profile.owner : null} inputRef={searchInputRef} value={searchInput} onSearch={updateSearch} onValueChange={value => {
                  setSearchDraft(current => current.pending ? { ...current, value } : { query, value, pending: false })
                  if (!value.trim() && query) updateSearch('')
                }} />
            {!mobileFeed && <Button {...composerProps} className="community-compose-tool" variant="brandSolid">한 곡 올리기</Button>}

          </div>
          {query && <div className={empty && sort === 'popular' ? 'sr-only' : 'community-search-summary'} role="status">
            <span>‘{query}’ 검색 결과{empty && ' 0건'}</span>
            {!empty && <Button size="small" variant="ghost" onClick={clearSearch}>검색 초기화</Button>}
          </div>}
          {filter !== 'all' && requestedPet && <p className="community-filterhint">{filter === 'same' ? `${requestedPet.name}와 같은 펫을 가진 사람들의 음악이에요.` : `${requestedPet.name}와 다른 펫의 음악을 만나보세요.`}</p>}
          {feed.isPending && <MusicListSkeleton label="음악을 불러오고 있어요." />}
          {feed.isError && <RequestErrorNotice error={feed.error} action={blocked => <Button loading={feed.isFetching} disabled={feed.isFetching || blocked} onClick={() => void feed.refetch()}>다시 불러오기</Button>}>글 목록을 불러오지 못했어요.</RequestErrorNotice>}
          {like.isError && <RequestErrorNotice error={like.error}>공감을 반영하지 못했어요. 잠시 후 다시 눌러주세요.</RequestErrorNotice>}
          <div className="community-posts">
            {posts.map((post) => <PostCard key={post.id} post={post} linkCaption={mobileFeed} liked={signedIn && post.liked}
              onRequireLogin={() => setLoginOpen(true)}
              liking={pendingLikeIds.has(post.id) || feed.isPlaceholderData}
              onLike={() => { if (!signedIn) { setLoginOpen(true); return } return likePost({ id: post.id, liked: !post.liked }) }}
              onEdit={() => { if (post.own) setComposer(current => ({ key: (current?.key ?? 0) + 1, open: true, post })) }}
              deleting={remove.isPending && remove.variables === post.id}
              onDelete={() => deletePost(post.id)} />)}
            {empty && query && <ResultSection
              size="medium" className="community-empty-search" asset={<CommunityIcon name="search" />}
              title={sort === 'popular' ? `‘${query}’에 대한 인기순 검색 결과가 없어요` : '검색 결과가 없어요'}
              description={sort === 'popular' ? '인기순에는 최근 7일 안에 올라와 공감을 받은 글만 보여요.' : '다른 단어로 검색하거나 검색어를 지워보세요.'}
              primaryActionProps={{ children: '검색어 지우기', variant: 'brandSolid', onClick: clearSearch }}
              secondaryActionProps={sort === 'popular' ? { children: '최신순으로 보기', onClick: () => setSort('latest') } : undefined}
            />}
            {empty && !query && (sort === 'popular' ? <ResultSection
              size="medium" asset={<CommunityIcon name="music" />}
              title="지금 보여줄 인기글이 없어요"
              description="최근 7일 안에 올라와 공감을 받은 글이 여기에 표시돼요."
              actions={<Button onClick={() => setSort('latest')}>최신 글 보기</Button>} /> : <ResultSection
              size="medium"
              asset={<CommunityIcon name="music" />}
              title={filter !== 'all' ? '이 취향의 공유곡이 아직 없어요' : view === 'mine' ? '아직 공유한 음악이 없어요' : '첫 번째 음악을 들려주세요'}
              description={filter !== 'all' ? '다른 취향의 음악도 둘러보세요.' : '좋아하는 곡과 짧은 이야기를 남겨보세요.'}
              actions={filter !== 'all' ? <Button onClick={() => setFilter('all')}>전체 음악 둘러보기</Button>
                : !mobileFeed && <Button onClick={openComposer}>{signedIn ? '한 곡 올리기' : '로그인하고 한 곡 올리기'}</Button>} />)}
          </div>
          {feed.hasNextPage && <Button loading={feed.isFetchingNextPage} disabled={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>음악 더 보기</Button>}
        </main>

      </div>
      {mobileFeed && <div className="community-compose-fab">
        <FloatingActionButton.Root {...composerProps} extended>
          <FloatingActionButton.Icon svg={<IconPlusLine />} /><FloatingActionButton.Label>한 곡 올리기</FloatingActionButton.Label>
        </FloatingActionButton.Root>
      </div>}
      {composer && <ShareComposer key={composer.key} open={composer.open} initialPost={composer.post} initialTrack={composer.track} authorName={profile.name} pet={getPet(profile.avatarSlug)} onClose={closeComposer} onPublish={publish} onExitComplete={() => composerTriggerRef.current?.focus()} />}
      <AlertDialog.Root open={loginOpen} onOpenChange={setLoginOpen}>
        <Portal><AlertDialog.Positioner><AlertDialog.Backdrop /><AlertDialog.Content>
          <AlertDialog.Header><AlertDialog.Title>로그인하고 함께해요</AlertDialog.Title><AlertDialog.Description>로그인하면 글과 댓글을 쓰고 공감할 수 있어요.</AlertDialog.Description></AlertDialog.Header>
          <AlertDialog.Footer>
            <ResponsivePair gap="x2">
              <AlertDialog.Action asChild><Button>계속 둘러보기</Button></AlertDialog.Action>
              <Button asChild variant="brandSolid"><Link to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}>Spotify 연결하기</Link></Button>
            </ResponsivePair>
          </AlertDialog.Footer>
        </AlertDialog.Content></AlertDialog.Positioner></Portal>
      </AlertDialog.Root>
    </div>
  )
}

function CommunityPage() {
  const profile = useProfile()
  const sessionId = useAuthStore((state) => state.sessionId)
  const location = useLocation()
  const parsed = ShareDraftSchema.safeParse(location.state)
  const draft = profile.signedIn && parsed.success && parsed.data.sourceSessionId === sessionId ? parsed.data : undefined

  return <CommunityContent key={profile.owner} profile={profile} initialTrack={draft?.shareTrack} />
}

export default CommunityPage
