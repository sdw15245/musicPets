/** 표시할 장르만 비중순으로 고른다. 동률이면 원래 순서를 유지한다. */
export function topGenres(vector: Record<string, number>, limit: number) {
  return Object.entries(vector)
    .filter(([, share]) => share > 0)
    .sort(([, a], [, b]) => b - a)
    .slice(0, limit)
}
