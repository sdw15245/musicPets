import { Link, useParams } from 'react-router-dom'
import { IconChevronLeftLine } from '@karrotmarket/react-monochrome-icon'
import { ResultSection } from 'seed-design/ui/result-section'
import PersonalLayout from '../mypage/PersonalLayout'
import Button from '../../shared/components/ui/Button'
import MusicListSkeleton from '../../shared/components/ui/MusicListSkeleton'
import RequestErrorNotice from '../../shared/components/ui/RequestErrorNotice'
import { ApiError } from '../../shared/api/error'
import GenreExplorer from '../result/GenreExplorer'
import AnalysisOverview from '../result/AnalysisOverview'
import ResultShareDialog from '../result/ResultShareDialog'
import CommunityBridge from '../community/CommunityBridge'
import PopularitySummary from '../result/PopularitySummary'
import { useHistoricalAnalysis } from './useHistory'
import { analysisDate } from './historyFormat'
import { isPopularityNotice } from '../result/analysisNotices'
import ArtistRecommendations from '../result/ArtistRecommendations'

export default function HistoryDetailPage() {
  const { id = '' } = useParams()
  const query = useHistoricalAnalysis(id)
  const result = query.data
  const notices = result?.warnings.filter(warning => !isPopularityNotice(warning)) ?? []
  const missing = query.error instanceof ApiError && query.error.status === 404
  return <PersonalLayout taste title="지난 분석 결과" description={result ? analysisDate(result.analyzedAt) + '에 기록한 취향이에요.' : '그날의 음악 취향을 다시 만나보세요.'}>
    <Button asChild size="small" variant="ghost" className="personal-back-link"><Link to="/history"><IconChevronLeftLine size={16} aria-hidden="true" />분석 기록 목록</Link></Button>
    {query.isPending && <MusicListSkeleton label="분석 결과를 불러오고 있어요." />}
    {missing ? <ResultSection size="medium" title="기록을 찾을 수 없어요" description="삭제했거나 보관 기간이 지난 기록일 수 있어요." /> :
      query.isError && <RequestErrorNotice error={query.error} retry={query}>분석 결과를 불러오지 못했어요.</RequestErrorNotice>}
    {result && <div className="personal-detail" data-pet={result.character?.slug}>
      <AnalysisOverview data={result} historical notices={notices} actions={<><ResultShareDialog data={result} /><CommunityBridge petSlug={result.character?.slug} petName={result.character?.name} /></>} />
      <div className="result-details-grid">
      <section className="personal-detail-card" aria-labelledby="history-artists"><h2 id="history-artists">그날의 추천 아티스트</h2>
        <ArtistRecommendations artists={result.recommendedArtists} />
        {!result.recommendedArtists.length && <p>{result.recommendationsPending ? '아티스트를 찾는 중에 저장된 기록이에요.' : '이 기록에는 추천 아티스트가 없어요.'}</p>}
      </section>
      <div className="result-listening-details">
        <GenreExplorer vector={result.genres.vector} trackCount={result.genres.trackCount} />
        <PopularitySummary data={result} />
      </div>
      </div>
    </div>}
  </PersonalLayout>
}
