import type { RequestLimitState } from '../../api/useRequestLimit'
import ErrorNotice from './ErrorNotice'

export default function RequestLimitNotice({ limit }: { limit: RequestLimitState }) {
  return (
    <ErrorNotice title={limit.app ? '요청이 잠시 제한됐어요' : limit.quota ? 'Spotify 사용량 한도에 도달했어요' : 'Spotify 요청이 잠시 제한됐어요'}>
      {limit.remaining > 0 ? `${limit.remaining}초 후 다시 시도할 수 있어요.` : '지금 다시 시도할 수 있어요.'}
      {limit.quota && ' 한도가 풀리기까지 더 걸릴 수도 있어요.'}
    </ErrorNotice>
  )
}
