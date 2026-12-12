import { useEffect, useState, type ReactNode } from 'react'
import type { AnalysisResult } from '../analysis/schemas'
import { analysisPeriodLabel } from '../analysis/analysisPeriod'
import { genreLabel } from '../analysis/genreLabels'
import AnalysisDetailStatus from './AnalysisDetailStatus'
import AnalysisMetricHelp from './AnalysisMetricHelp'
import { characters } from '../../shared/characters'
import { prefersReducedMotion } from '../../shared/motion'
import { useMobileViewport } from '../../shared/useMobileViewport'

// The reveal brings the score's line in at 680ms (`.is-new-result .analysis-match` in result.css).
const matchLineDelay = 680

/** Counts up once when a fresh result arrives; saved results and reduced motion show the value at once. */
function MatchScore({ value, animate }: { value: number; animate: boolean }) {
  const [shown, setShown] = useState(() => animate && !prefersReducedMotion() ? 0 : value)
  useEffect(() => {
    if (shown === value) return
    const start = performance.now() + matchLineDelay
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min(Math.max(now - start, 0) / 900, 1)
      setShown(Math.round(value * (1 - (1 - progress) ** 3)))
      if (progress < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
    // Runs once per mount: the key on ResultContent remounts for a new result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <>
    <span className="analysis-match-value"><strong>{shown}%</strong> 매칭</span>
    <span className="analysis-match-meter" aria-hidden="true"><span style={{ width: shown + '%' }} /></span>
  </>
}

function leadingGenres(vector: Record<string, number>) {
  return Object.entries(vector)
    .filter(([, share]) => share > 0)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 2)
    .map(([genre]) => genre)
}

export default function AnalysisOverview({ data, historical = false, reveal = false, showPeriod = true, actions }: { data: AnalysisResult; historical?: boolean; reveal?: boolean; showPeriod?: boolean; actions?: ReactNode }) {
  const notices = data.notices.overview
  const pet = data.character
  const catalog = characters.find(item => item.slug === pet?.slug)
  const story = catalog?.story
  const favorites = leadingGenres(catalog?.vector ?? {})
  const sharedGenre = data.genres.trackCount > 0 && leadingGenres(data.genres.vector).find(genre => favorites.includes(genre))
  const reason = sharedGenre && pet
    ? <p className="analysis-match-reason">내 음악과 {pet.name}의 취향 모두에서 {genreLabel(sharedGenre)} 비중이 높아요.</p>
    : null
  const mobile = useMobileViewport()
  const identity = <div className="analysis-identity">
    {pet ? <>
      <p className="analysis-pet-label">나를 닮은 음악 펫</p>
      <h2 className="analysis-pet-title">{pet.name}</h2>
      {catalog?.description && <p className="analysis-pet-description">{catalog.description}</p>}
      <div className="analysis-metric-label analysis-match">
        <MatchScore value={Math.round(pet.score * 100)} animate={reveal} />
        <AnalysisMetricHelp title="매칭 점수 안내" description="내 장르 비중이 펫이 좋아하는 장르와 얼마나 비슷한지 나타내요." />
      </div>
      {!mobile && reason}
    </> : <><h2>아직 음악 펫을 찾지 못했어요</h2><p>청취 기록이나 장르 정보가 부족해요. 음악을 더 듣고 다시 분석해주세요.</p></>}
  </div>
  return <section className={`analysis-overview${reveal ? ' is-new-result' : ''}`} data-pet={pet?.slug} aria-label="음악 취향 요약">
    {pet && <div className="analysis-pet pet-stage">
      <img className="pet-photo" src={catalog?.imageUrl ?? pet.imageUrl} alt={pet.name} width={640} height={640} />
      {mobile && identity}
    </div>}
    <div className="analysis-story">
      {showPeriod && <p className="analysis-period">{analysisPeriodLabel(data)} · {data.genres.trackCount}곡 분석</p>}
      {!!notices.length && <aside className="analysis-notices" aria-label="분석 안내">{notices.map(warning => <p key={warning}>{warning}</p>)}</aside>}
      {(!mobile || !pet) && identity}
      {mobile && reason}
      <div className="profile-card">
        {data.profilePending ? historical ? <p>취향 해설이 완료되기 전에 저장된 기록이에요.</p> : <AnalysisDetailStatus id={data.id} section="profile" /> :
          <p className="profile-comment">{data.profile?.comment || '청취 기록에서 발견한 장르와 펫을 살펴보세요.'}</p>}
      </div>
      {actions && <div className="analysis-overview-actions">{actions}</div>}
    </div>
    {/* Its own row, below the pet's: opening the story must not stretch the stage and drop the pet. */}
    {story && <details className="pet-story"><summary>{pet?.name}의 이야기</summary><p>{story}</p></details>}
  </section>
}
