const legacyPopularityWarning = '일부 곡의 청취자 수가 없어 대중성 분석에서 제외했어요.'

// 배포 중 이전 서버가 warnings만 보낼 때에 한해 문구로 위치를 복원한다.
function legacyNotice(message: string) {
  const popularity = message === legacyPopularityWarning || message.includes('Last.fm 청취자 수')
  return { type: popularity ? 'POPULARITY' : 'GENERAL', message }
}

export function analysisNotices(notices: { type: string; message: string }[] | undefined, warnings: string[] = []) {
  const overview: string[] = []
  const popularity: string[] = []
  for (const { type, message } of notices ?? warnings.map(legacyNotice)) {
    if (type === 'POPULARITY') {
      popularity.push(message === legacyPopularityWarning
        ? '확인할 수 있는 곡의 Last.fm 청취자 수만 대중성 계산에 사용했어요.' : message)
    } else overview.push(message)
  }
  return { overview, popularity }
}
