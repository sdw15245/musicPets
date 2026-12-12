import type { AnalysisResult } from './schemas'

/** Subtract the displayed tenths of a percent, including genres absent from one record. */
export function compareGenreShares(previous = 0, current = 0) {
  const before = Math.round(previous * 1000)
  const after = Math.round(current * 1000)
  return { before: before / 10, after: after / 10, difference: (after - before) / 10 }
}

/** "+0.3%p" / "−3.1%p" / "변화 없음": the sign carries the direction; colour (data-trend) only reinforces it. */
export const genreDifferenceLabel = (difference: number) =>
  difference === 0 ? '변화 없음' : `${difference > 0 ? '+' : '−'}${Math.abs(difference).toFixed(1)}%p`
export const genreTrend = (difference: number) => difference > 0 ? 'up' : difference < 0 ? 'down' : undefined

export function previousAnalysis(current: AnalysisResult, records: AnalysisResult[]) {
  const timestamp = Date.parse(current.analyzedAt)
  return records.filter(record => record.id !== current.id && Date.parse(record.analyzedAt) < timestamp)
    .sort((a, b) => Date.parse(b.analyzedAt) - Date.parse(a.analyzedAt))[0]
}
