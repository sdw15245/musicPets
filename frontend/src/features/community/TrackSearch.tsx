import { useEffect, useRef, useState } from 'react'
import { useScaleFeedback } from '@seed-design/react'
import { List, ListButtonItem } from 'seed-design/ui/list'
import { SearchInput } from 'seed-design/ui/search-input'
import { isSpotifyReauthorizationRequired } from '../../shared/api/error'
import SpotifyReconnectNotice from '../auth/SpotifyReconnectNotice'
import RequestLimitNotice from '../../shared/components/ui/RequestLimitNotice'
import { useRequestLimit } from '../../shared/api/useRequestLimit'
import Button from '../../shared/components/ui/Button'
import type { CommunityTrack } from './schemas'
import TrackArtwork from './TrackArtwork'
import CommunityIcon from './CommunityIcon'
import ErrorNotice from '../../shared/components/ui/ErrorNotice'
import LoadingStatus from '../../shared/components/ui/LoadingStatus'
import { useLowerKeyboardOnTouch } from './useLowerKeyboardOnTouch'
import { useTrackSearch } from './useTrackSearch'

// One result as a SEED List row. The row (li) takes the scale feedback: on the button it would become the
// containing block of List's full-row highlight and press area.
function TrackOption({ track, onSelect }: { track: CommunityTrack; onSelect: (track: CommunityTrack) => void }) {
  const { scaleFeedbackRef, scaleFeedbackClassName } = useScaleFeedback()
  return <ListButtonItem rootRef={scaleFeedbackRef} rootProps={{ className: `share-option ${scaleFeedbackClassName}` }}
    aria-label={`${track.name} — ${track.artist}`} onClick={() => onSelect(track)}
    prefix={<TrackArtwork track={track} />} title={track.name} detail={track.artist} suffix={<CommunityIcon name="plus" />} />
}

export default function TrackSearch({ onSelect }: { onSelect: (track: CommunityTrack) => void }) {
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [composing, setComposing] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  // Touching or scrolling the results (or anywhere in the dialog outside the field) lowers the phone keyboard.
  useLowerKeyboardOnTouch(inputRef)
  const { search, requestBlock } = useTrackSearch(query)
  const limit = useRequestLimit([requestBlock, search.error])
  const reconnect = isSpotifyReauthorizationRequired(requestBlock) || isSpotifyReauthorizationRequired(search.error)
  const pauseAutomaticSearch = !!requestBlock || !!limit || reconnect
  const trimmed = input.trim()
  const current = !!trimmed && query === trimmed && !composing
  const waiting = !!trimmed && !current && !pauseAutomaticSearch
  useEffect(() => {
    if (!trimmed || composing || pauseAutomaticSearch || trimmed === query) return
    const timer = window.setTimeout(() => setQuery(trimmed), 500)
    return () => window.clearTimeout(timer)
  }, [trimmed, composing, pauseAutomaticSearch, query])
  const submit = () => {
    if (!trimmed || composing || (current && search.isFetching) || limit?.blocked || reconnect) return
    if (trimmed === query) void search.refetch()
    else setQuery(trimmed)
  }
  return <>
    {/* SEED Search Input (Enter searches now, the clear button empties the field and its results) beside a 검색 button
        that shows the request in progress. Typing alone searches after a pause. */}
    <div className="share-tag-entry">
      <SearchInput ref={inputRef} value={input} onValueChange={value => { setInput(value); if (!value.trim()) setQuery('') }} onSubmit={() => submit()}
        aria-label="곡 검색" placeholder="곡명 또는 아티스트" clearButtonLabel="곡 검색어 지우기"
        inputProps={{
          autoComplete: 'off', maxLength: 100, onCompositionStart: () => setComposing(true), onCompositionEnd: () => setComposing(false),
          // Escape belongs to the dialog; a native search field would also clear what was typed.
          onKeyDown: event => { if (event.key === 'Escape') event.preventDefault() },
        }} />
      <Button type="button" loading={current && search.isFetching} disabled={!trimmed || composing || (current && search.isFetching) || limit?.blocked || reconnect} onClick={submit}>검색</Button>
    </div>
    {limit ? <RequestLimitNotice limit={limit} /> : reconnect
      ? <SpotifyReconnectNotice /> : current && search.isError && <ErrorNotice>곡을 검색하지 못했어요. 다시 검색해주세요.</ErrorNotice>}
    <div className="share-options" aria-busy={waiting || (current && search.isFetching)}>
      {waiting ? <p role="status">입력을 마치면 검색해요.</p> : current && search.isFetching ? <LoadingStatus>Spotify에서 검색하고 있어요.</LoadingStatus> : current && !!search.data?.length &&
        <List className="share-track-list">{search.data.map(item => <TrackOption key={item.uri} track={item} onSelect={onSelect} />)}</List>}
      {current && search.isSuccess && !search.isFetching && !search.data.length && <p role="status">검색 결과가 없어요. 다른 제목이나 아티스트로 찾아보세요.</p>}
    </div>
  </>
}
