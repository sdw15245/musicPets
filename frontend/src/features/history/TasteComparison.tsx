import { useId, useState } from 'react'
import { SelectContent, SelectGroup, SelectItem, SelectRoot, SelectTrigger } from 'seed-design/ui/select'
import Button from '../../shared/components/ui/Button'
import type { AnalysisResult } from '../analysis/schemas'
import { analysisPeriod } from '../analysis/analysisPeriod'
import { analysisDate } from './historyFormat'
import { genreLabel } from '../analysis/genreLabels'
import { resolveCharacter } from '../../shared/characters'
import './taste-comparison.css'

import { genrePercent as percent, genreDifference } from '../analysis/genreComparison'

const NOTABLE_CHANGE = 2
const INITIAL_GENRES = 3

/** "+0.3%p" / "−3.1%p" / "변화 없음": the sign carries the direction, colour only reinforces it. */
function differenceLabel(difference: number) {
  return difference === 0 ? '변화 없음' : `${difference > 0 ? '+' : '−'}${Math.abs(difference).toFixed(1)}%p`
}

function PetSummary({ record }: { record: AnalysisResult }) {
  const pet = record.character
  return <div className="comparison-pet">
    <span className="comparison-pet-image pet-stage" data-pet={pet?.slug} aria-hidden="true">
      {pet && <img src={resolveCharacter(pet.slug)?.thumbUrl ?? pet.imageUrl} alt="" width={40} height={40} />}
    </span>
    <span className="comparison-pet-copy"><strong>{pet?.name ?? '펫 정보 없음'}</strong>
      {pet && <span className="comparison-track-count">{Math.round(pet.score * 100)}% 매칭</span>}</span>
  </div>
}

export default function TasteComparison({ records }: { records: AnalysisResult[] }) {
  const [selected, setSelected] = useState(records[1].id)
  const [expanded, setExpanded] = useState(false)
  const listId = useId()
  const latest = records[0]
  const previous = records.find(record => record.id === selected && record.id !== latest.id) ?? records[1]
  const changes = [...new Set([...Object.keys(latest.genres.vector), ...Object.keys(previous.genres.vector)])]
    .filter(genre => (latest.genres.vector[genre] ?? 0) > 0 || (previous.genres.vector[genre] ?? 0) > 0)
    .map(genre => {
      const before = percent(previous.genres.vector[genre]), after = percent(latest.genres.vector[genre])
      // Match the displayed precision, so 5.2 → 5.5 is consistently +0.3%p.
      return { genre, name: genreLabel(genre), before, after, difference: genreDifference(previous.genres.vector[genre], latest.genres.vector[genre]) }
    })
    .sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference) || b.after - a.after)
    .slice(0, 5)
  const largest = changes[0]
  const visible = expanded ? changes : changes.slice(0, INITIAL_GENRES)
  // Shares move a little between any two analyses; below this they are not a change worth headlining.
  const steady = !!largest && Math.abs(largest.difference) < NOTABLE_CHANGE
  // Bars keep true proportions on a shared axis: 0% to the largest shown share rounded up to 10%, labelled below the
  // list. (Stretching the largest share to full width made 27.6% look like the whole taste.)
  const scale = Math.max(10, Math.ceil(Math.max(...changes.map(change => Math.max(change.before, change.after))) / 10) * 10)

  const samePet = previous.character?.slug === latest.character?.slug && !!latest.character
  return <section className="taste-comparison" data-pet={latest.character?.slug} aria-labelledby="comparison-title">
    <header className="comparison-heading"><h2 id="comparison-title">취향 변화</h2>
      <p className="comparison-pet-change">{samePet ? `${latest.character!.name}를 다시 만났어요` : `${previous.character?.name ?? '펫 없음'} → ${latest.character?.name ?? '펫 없음'}`}</p>
    </header>
    <div className="comparison-periods">
      {/* Each tile reads label → date → pet. The previous record's label is the SEED Select's own Field Label, so the
          chosen date always says what it is; the recent tile's static date copies that layout. */}
      <div className="comparison-period">
        <SelectRoot label="이전 기록" value={[previous.id]} onValueChange={([value]) => { if (!value) return; setSelected(value); setExpanded(false) }}>
          <SelectTrigger />
          <SelectContent>
            <SelectGroup>
              {records.slice(1).map(record => <SelectItem key={record.id} value={record.id} label={analysisDate(record.analyzedAt)} />)}
            </SelectGroup>
          </SelectContent>
        </SelectRoot>
        <PetSummary record={previous} />
      </div>
      <span className="comparison-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" /></svg></span>
      <div className="comparison-period is-recent">
        <div className="comparison-recent-date">
          <span className="comparison-period-label">최근 기록</span>
          <time dateTime={latest.analyzedAt}>{analysisDate(latest.analyzedAt)}</time>
        </div>
        <PetSummary record={latest} />
      </div>
    </div>
    {analysisPeriod(previous) !== analysisPeriod(latest) && <p className="comparison-note">두 기록의 분석 기간이 달라요.</p>}
    {largest ? <>
      <div key={previous.id} className="comparison-highlight">
        <p>{largest.difference === 0 ? '두 기록의 장르 비중이 같아요.' : steady ? '장르 비중이 거의 그대로예요.' : `${largest.name} 비중이 가장 크게 ${largest.difference > 0 ? '늘었어요.' : '줄었어요.'}`}</p>
        {steady ? largest.difference !== 0 && <span className="comparison-steady">모든 장르의 변화가 {NOTABLE_CHANGE}%p 미만이에요.</span>
          : <strong data-trend={largest.difference > 0 ? 'up' : 'down'}>{largest.difference > 0 ? '+' : '−'}{Math.abs(largest.difference).toFixed(1)}%p</strong>}
      </div>
      <div className="comparison-legend" aria-hidden="true"><span className="is-recent">최근</span><span className="is-previous">이전</span></div>
      {/* One row per genre: the recent share as a bar, the previous share as a tick on it, the change beside it. */}
      <ol id={listId} className="comparison-genres" aria-label="장르 비중 변화">
        {visible.map(change => <li key={change.genre}>
          <h3>{change.name}</h3>
          <span className="comparison-bar-track" aria-hidden="true">
            <span className="comparison-bar" style={{ width: change.after / scale * 100 + '%' }} />
            {change.difference !== 0 && <span className="comparison-bar-previous" style={{ left: change.before / scale * 100 + '%' }} />}
          </span>
          <span className="comparison-genre-value">
            <strong>{change.after.toFixed(1)}%</strong>
            <span className="comparison-difference" data-trend={change.difference > 0 ? 'up' : change.difference < 0 ? 'down' : undefined}>{differenceLabel(change.difference)}</span>
          </span>
          <span className="sr-only">이전 {change.before.toFixed(1)}%, 최근 {change.after.toFixed(1)}%</span>
        </li>)}
      </ol>
      <div className="comparison-axis" aria-hidden="true"><span>0%</span><span>{scale}%</span></div>
      {changes.length > INITIAL_GENRES && <Button className="comparison-expand" variant="ghost" size="small" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded(value => !value)}>{expanded ? '주요 변화만 보기' : '장르 비교 더 보기'}</Button>}
    </> : <p className="comparison-note">비교할 장르 정보가 부족해요.</p>}
  </section>
}
