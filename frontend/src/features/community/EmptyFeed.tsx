import type { ReactNode } from 'react'
import { ResultSection } from 'seed-design/ui/result-section'
import Button from '../../shared/components/ui/Button'
import CommunityIcon from './CommunityIcon'
import type { useFeedParams } from './useFeedParams'

interface Props {
  params: Pick<ReturnType<typeof useFeedParams>, 'query' | 'sort' | 'view' | 'filter' | 'setSort'>
  clearSearch: () => void
  clearFilter: () => void
  composeAction: ReactNode
}

export default function EmptyFeed({ params, clearSearch, clearFilter, composeAction }: Props) {
  const { query, sort, view, filter, setSort } = params
  const popular = sort === 'popular'
  const showLatest = () => setSort('latest')
  if (query) return <ResultSection
    size="medium" className="community-empty-search" asset={<CommunityIcon name="search" />}
    title={popular ? `‘${query}’에 대한 인기순 검색 결과가 없어요` : '검색 결과가 없어요'}
    description={popular ? '인기순에는 최근 7일 안에 올라와 공감을 받은 글만 보여요.' : '다른 단어로 검색하거나 검색어를 지워보세요.'}
    primaryActionProps={{ children: '검색어 지우기', variant: 'brandSolid', onClick: clearSearch }}
    secondaryActionProps={popular ? { children: '최신순으로 보기', onClick: showLatest } : undefined}
  />

  if (popular) return <ResultSection
    size="medium" asset={<CommunityIcon name="music" />}
    title="지금 보여줄 인기글이 없어요"
    description="최근 7일 안에 올라와 공감을 받은 글이 여기에 표시돼요."
    actions={<Button onClick={showLatest}>최신 글 보기</Button>}
  />

  if (filter !== 'all') return <ResultSection
    size="medium" asset={<CommunityIcon name="music" />}
    title="이 취향의 공유곡이 아직 없어요"
    description="다른 취향의 음악도 둘러보세요."
    actions={<Button onClick={clearFilter}>전체 음악 둘러보기</Button>}
  />

  return <ResultSection
    size="medium" asset={<CommunityIcon name="music" />}
    title={view === 'mine' ? '아직 공유한 음악이 없어요' : '첫 번째 음악을 들려주세요'}
    description="좋아하는 곡과 짧은 이야기를 남겨보세요."
    actions={composeAction}
  />
}
