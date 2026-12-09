import type { ReactNode } from 'react'
import { useRequestLimit } from '../../api/useRequestLimit'
import Button from './Button'
import ErrorNotice from './ErrorNotice'
import RequestLimitNotice from './RequestLimitNotice'

/** A query (or anything with `refetch`) that the notice can fetch again. */
interface Retry { refetch: () => unknown; isFetching?: boolean }

/**
 * An error message with an optional follow-up. `retry` gives the usual "fetch again" button; `action` is for anything
 * else. Both are disabled while the request limit blocks new requests.
 */
export default function RequestErrorNotice({ error, children, action, retry, retryLabel = '다시 불러오기', retrySize = 'medium' }: {
  error: unknown; children: ReactNode; action?: (blocked: boolean) => ReactNode
  retry?: Retry; retryLabel?: string; retrySize?: 'small' | 'medium'
}) {
  const limit = useRequestLimit([error])
  const follow = action ?? (retry && ((blocked: boolean) => <Button size={retrySize} disabled={blocked} loading={retry.isFetching}
    onClick={() => void retry.refetch()}>{retryLabel}</Button>))
  if (limit) return <>
    <RequestLimitNotice limit={limit} />
    {follow && <div className="reco-actions">{follow(limit.blocked)}</div>}
  </>
  return <ErrorNotice action={follow?.(false)}>{children}</ErrorNotice>
}
