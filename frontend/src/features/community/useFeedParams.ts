import { useSearchParams } from 'react-router-dom'
import type { FeedSort } from './FeedSortMenu'
import { getPet, type FeedView } from './model'

export type PetFilter = 'all' | 'same' | 'other'

/** The community feed's state kept in the address (?pet, ?filter, ?sort, ?q, ?view), so reloads and shared links keep it. */
export function useFeedParams({ canFilter, signedIn }: { canFilter: boolean; signedIn: boolean }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedPet = canFilter ? getPet(searchParams.get('pet')) : undefined
  const requestedFilter = searchParams.get('filter')
  const filter: PetFilter = canFilter && (requestedFilter === 'same' || requestedFilter === 'other')
    ? requestedFilter : canFilter && requestedPet && !requestedFilter ? 'same' : 'all'
  const sort: FeedSort = searchParams.get('sort') === 'popular' ? 'popular' : 'latest'
  const query = (searchParams.get('q') ?? '').trim().replace(/^#+/, '').trim().slice(0, 100)
  const view: FeedView = signedIn && searchParams.get('view') === 'mine' ? 'mine' : 'discover'

  const update = (change: (next: URLSearchParams) => void) => setSearchParams(current => {
    const next = new URLSearchParams(current)
    change(next)
    return next
  })

  return {
    requestedPet, filter, sort, query, view,
    setQuery: (value: string) => update(next => {
      if (value) next.set('q', value)
      else next.delete('q')
    }),
    // A pet from a shared link keeps ?filter even for "all", so the link's pet is not reapplied as "same".
    setFilter: (value: PetFilter) => update(next => {
      if (value === 'all' && !requestedPet) next.delete('filter')
      else next.set('filter', value)
    }),
    setSort: (value: FeedSort) => update(next => {
      if (value === 'latest') next.delete('sort')
      else next.set('sort', value)
    }),
  }
}
