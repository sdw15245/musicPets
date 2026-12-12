import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useRecentSearches } from './useRecentSearches'
import type { FeedSort } from './FeedSortMenu'
import { getPet, type FeedView } from './model'

export type PetFilter = 'all' | 'same' | 'other'

const searchTerm = (raw: string) => raw.replace(/^[#\s]+/, '').slice(0, 100).trimEnd()

function useFeedSearch(query: string, owner: string | null, commit: (term: string) => void) {
  const history = useRecentSearches(owner)
  const [draft, setDraft] = useState({ query, value: query, pending: false })

  // Preserve typing that overtakes the router, but discard drafts on history navigation.
  if (draft.pending && draft.query === query) setDraft({ ...draft, pending: false })
  if (!draft.pending && draft.query !== query) setDraft({ query, value: query, pending: false })

  function submit(raw: string) {
    const term = searchTerm(raw)
    history.add(term)
    setDraft({ query: term, value: term, pending: true })
    commit(term)
  }

  return {
    value: draft.value,
    history: owner ? history : null,
    onSearch: submit,
    onValueChange(value: string) {
      if (!value.trim() && draft.query) submit('')
      else setDraft(current => ({ ...current, value }))
    },
  }
}

/** The community feed's state kept in the address (?pet, ?filter, ?sort, ?q, ?view), so reloads and shared links keep it. */
export function useFeedParams({ canFilter, owner }: { canFilter: boolean; owner: string | null }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedPet = canFilter ? getPet(searchParams.get('pet')) : undefined
  const requestedFilter = searchParams.get('filter')
  const filter: PetFilter = canFilter && (requestedFilter === 'same' || requestedFilter === 'other')
    ? requestedFilter : canFilter && requestedPet && !requestedFilter ? 'same' : 'all'
  const sort: FeedSort = searchParams.get('sort') === 'popular' ? 'popular' : 'latest'
  const query = searchTerm(searchParams.get('q') ?? '')
  const view: FeedView = owner && searchParams.get('view') === 'mine' ? 'mine' : 'discover'

  const update = (change: (next: URLSearchParams) => void) => setSearchParams(current => {
    const next = new URLSearchParams(current)
    change(next)
    return next
  })

  const search = useFeedSearch(query, owner, term => update(next => {
    if (term) next.set('q', term)
    else next.delete('q')
  }))

  return {
    requestedPet, filter, sort, query, view, search,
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
