import type { AnalysisResult } from './schemas'

export const genrePercent = (value = 0) => Math.round(value * 1000) / 10
export const genreDifference = (before = 0, after = 0) =>
  Math.round((genrePercent(after) - genrePercent(before)) * 10) / 10

/** "+0.3%p" / "−3.1%p" / "변화 없음": the sign carries the direction; colour (data-trend) only reinforces it. */
export const genreDifferenceLabel = (difference: number) =>
  difference === 0 ? '변화 없음' : `${difference > 0 ? '+' : '−'}${Math.abs(difference).toFixed(1)}%p`
export const genreTrend = (difference: number) => difference > 0 ? 'up' : difference < 0 ? 'down' : undefined

export function previousAnalysis(current: AnalysisResult, records: AnalysisResult[]) {
  const timestamp = Date.parse(current.analyzedAt)
  return records.filter(record => record.id !== current.id && Date.parse(record.analyzedAt) < timestamp)
    .sort((a, b) => Date.parse(b.analyzedAt) - Date.parse(a.analyzedAt))[0]
}
