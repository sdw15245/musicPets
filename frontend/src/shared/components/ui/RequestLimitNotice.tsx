import type { RequestLimitState } from '../../api/useRequestLimit'
import ErrorNotice from './ErrorNotice'

export function RequestLimitMessage({ limit }: { limit: RequestLimitState }) {
  if (limit.blocked && !limit.remaining) return <>잠시 후 다시 시도해주세요.</>
  return <>
    {limit.remaining > 0 ? `${limit.remaining}초 후 다시 시도할 수 있어요.` : '지금 다시 시도할 수 있어요.'}
    {limit.quota && ' 한도가 풀리기까지 더 걸릴 수도 있어요.'}
  </>
}

export default function RequestLimitNotice({ limit }: { limit: RequestLimitState }) {
  const title = limit.app ? '요청 제한' : limit.quota ? 'Spotify 사용량 한도' : 'Spotify 요청 제한'
  return <ErrorNotice title={title}><RequestLimitMessage limit={limit} /></ErrorNotice>
}
