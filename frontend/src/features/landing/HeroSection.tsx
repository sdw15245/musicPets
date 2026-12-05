import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Skeleton, useBreakpointValue } from '@seed-design/react'
import Button from '../../shared/components/ui/Button'
import TastePreview, { type ShownTaste } from '../../shared/components/TastePreview'
import HeroGenreChips from './HeroGenreChips'
import type { LandingPresentation } from './useLandingPresentation'

interface HeroSectionProps {
  presentation: LandingPresentation
  onNavigate?: (key: 'intro' | 'characters') => void
}

function HeroSection({ onNavigate, presentation }: HeroSectionProps) {
  const { personal, analysis, loadingPreview, failed, footnote, actionTo, actionLabel, prefetchAction } = presentation
  const [shown, setShown] = useState<ShownTaste | null>(null)
  const mobile = useBreakpointValue({ base: true, md: false })
  // Only a card on screen has a pet to echo; placeholders leave the hero neutral.
  const echo = loadingPreview || failed ? null : shown
  const copy = (
    <div key="copy" className="music-hero-copy">
      {!mobile && <div className="hero-eyebrow">음악으로 만나는 나의 취향</div>}
      <h1>{personal ? <>음악으로 발견한,<br /><em>나의 취향.</em></> : <>좋아하는 음악 속에,<br /><em>나를 닮은 펫.</em></>}</h1>
      {mobile
        ? <p>{personal ? '최근 분석한 취향과 추천 아티스트를 다시 만나보세요.' : '최근 4주간 들은 Spotify 음악으로 내 펫을 찾아보세요.'}</p>
        : <p>{personal ? <>최근 분석한 음악 취향과 추천 아티스트를<br />저장된 결과에서 다시 확인해보세요.</> : <>최근 4주, 내가 즐겨 들은 음악은 어떤 모습일까요?<br />나를 닮은 음악 펫을 찾고 친구와 나눠보세요.</>}</p>}
      <div className="music-hero-actions">
        <Button asChild variant="brandSolid" size="large"><Link to={actionTo} onPointerEnter={prefetchAction} onFocus={prefetchAction}>{actionLabel}</Link></Button>
        <Button className="hero-how-link" variant="ghost" onClick={() => onNavigate?.('intro')} size={mobile ? 'medium' : 'large'}>이용 방법 보기</Button>
        {mobile && <Button variant="ghost" onClick={() => onNavigate?.('characters')}>펫 둘러보기</Button>}
      </div>
      {footnote && (!mobile || failed) && <p className="hero-footnote">{footnote}</p>}
    </div>
  )
  const preview = <div key="preview" className="hero-result-preview">
    {loadingPreview ? <div className="taste-preview taste-preview-placeholder" role="status" aria-label="음악 취향을 불러오는 중">
      {personal && <div className="preview-topline"><span className="preview-chip">나의 음악 펫</span></div>}
      <Skeleton radius="0" width="full" height="auto" className="preview-stage" />
      <div className="taste-preview-placeholder-lines">
        <Skeleton radius="8" width="40%" height="lineHeight.t8" />
        <Skeleton radius="8" width="75%" height="lineHeight.t5" />
      </div>
    </div> : failed ? <div className="taste-preview taste-preview-placeholder">
      <div className="taste-preview-placeholder-lines"><p>저장된 음악 취향을 확인하지 못했어요.</p><Button asChild variant="neutralWeak"><Link to="/result">결과 다시 확인하기</Link></Button></div>
    </div> : <>
      {!mobile && echo && echo.genres.length > 0 && <HeroGenreChips genres={echo.genres} moving={echo.moving} />}
      <TastePreview analysis={analysis} mobile={mobile} onShow={setShown} />
    </>}
  </div>
  // Keep keyboard order aligned with the layout and preserve the selected pet across resizes.
  return <div className="music-hero-surface" data-pet={echo?.pet ?? undefined}>
    <section className="music-hero">{mobile ? [preview, copy] : [copy, preview]}</section>
  </div>
}

export default HeroSection
