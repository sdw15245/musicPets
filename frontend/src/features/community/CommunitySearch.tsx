import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react'
import { Icon, Popover } from '@seed-design/react'
import { IconMagnifyingglassLine, IconXmarkLine } from '@karrotmarket/react-monochrome-icon'
import { List, ListButtonItem } from 'seed-design/ui/list'
import { SearchInput } from 'seed-design/ui/search-input'
import Button from '../../shared/components/ui/Button'
import { useRecentSearches } from './useRecentSearches'
import { useLowerKeyboardOnTouch } from './useLowerKeyboardOnTouch'

interface CommunitySearchProps {
  owner: string | null
  value: string
  inputRef: RefObject<HTMLInputElement | null>
  onValueChange: (value: string) => void
  onSearch: (query: string) => void
}

export default function CommunitySearch({ owner, value, inputRef, onValueChange, onSearch }: CommunitySearchProps) {
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const searchId = useId()
  const visible = expanded || !!value
  useEffect(() => {
    if (expanded) inputRef.current?.focus()
  }, [expanded, inputRef])
  const closeSearch = () => {
    setOpen(false)
    setExpanded(false)
    triggerRef.current?.focus()
  }
  const history = useRecentSearches(owner)
  const historyRef = useRef<HTMLDivElement>(null)
  const historyId = useId()
  const showHistory = !!owner && open

  // Lets go of the field so a phone keyboard goes down (SEED search). The recent-search popover closes first and the
  // blur waits a task: the closing popover returns focus to the field (queued after its commit), and a blur before that
  // would be undone by it and reopen the popover.
  const lowerKeyboard = useCallback(() => {
    setOpen(false)
    setTimeout(() => inputRef.current?.blur())
  }, [inputRef])
  // Touching or scrolling the feed lowers the keyboard; touches in the recent-search panel keep it up.
  useLowerKeyboardOnTouch(inputRef, { keep: historyRef, release: lowerKeyboard })

  const search = (input: string) => {
    const query = input.trim().replace(/^#+/, '').trim()
    history.add(query)
    onSearch(query)
    lowerKeyboard()
  }

  return <div className={`community-search-control${visible ? ' is-expanded' : ''}${value ? ' has-value' : ''}`}>
    <Button ref={triggerRef} className="community-search-toggle" variant="ghost" size="medium" layout="iconOnly"
      aria-label={visible ? '검색 닫기' : '검색 열기'} aria-expanded={visible} aria-controls={searchId}
      onClick={() => { if (visible) closeSearch(); else setExpanded(true) }}>
      <Icon svg={visible ? <IconXmarkLine /> : <IconMagnifyingglassLine />} />
    </Button>
    <Popover.Root open={showHistory} onOpenChange={setOpen} autoFocus={false} placement="bottom-start" gutter={8}>
    <Popover.Anchor asChild>
      {/* SEED Search Input: Enter submits (an Enter that confirms Korean input does not) and the clear button empties the
          field and so resets the search. Its own blurOnSubmit is off because it blurs before the recent-search popover
          closes; lowerKeyboard() blurs once the popover is done instead. */}
      <div id={searchId} className="community-search">
        <SearchInput ref={inputRef} value={value} onValueChange={onValueChange}
          /* The submitted value is what is visible, even while the router is committing the previous search. */
          onSubmit={search} blurOnSubmit={false}
          aria-label="본문 또는 태그 검색" placeholder="글 내용·태그 검색" clearButtonLabel="입력한 검색어 지우기"
          inputProps={{
            maxLength: 100, autoComplete: 'off',
            'aria-haspopup': owner ? 'dialog' : undefined, 'aria-expanded': owner ? showHistory : undefined, 'aria-controls': showHistory ? historyId : undefined,
            onFocus: event => { setExpanded(true); if (owner && !historyRef.current?.contains(event.relatedTarget)) setOpen(true) },
            onClick: () => { if (owner) setOpen(true) },
            onKeyDown: event => {
              if (event.key !== 'Escape') return
              // Escape closes the recent searches (SEED's layer listens before this) or the search itself. Preventing the
              // default keeps a native search field from also clearing the committed search.
              event.preventDefault()
              if (!showHistory && !value && triggerRef.current?.getClientRects().length) closeSearch()
            },
          }} />
      </div>
    </Popover.Anchor>
    {owner && <Popover.Positioner className="community-search-positioner">
      <Popover.Content ref={historyRef} id={historyId} className="community-search-history" width="360px" maxWidth="calc(100vw - 32px)">
        <Popover.Header className="community-search-history-heading">
          <Popover.Title>최근 검색어</Popover.Title>
          <Button variant="ghost" size="small" color="fg.neutralMuted" fontWeight="regular" disabled={!history.terms.length} onClick={() => { inputRef.current?.focus(); history.clear() }}>전체 삭제</Button>
        </Popover.Header>
        {/* Rows carry List's own 16px gutter; with the body's 4px they line up with the 20px header. */}
        <Popover.Body paddingX="x1">
          {history.terms.length ? <List className="community-recent-searches">
            {history.terms.map(term => <ListButtonItem key={term} title={term} aria-label={`최근 검색어 ${term} 검색`} onClick={() => {
              onValueChange(term)
              inputRef.current?.focus()
              search(term)
            }} suffix={<Button variant="ghost" size="small" layout="iconOnly" color="fg.neutralMuted" aria-label={`최근 검색어 ${term} 삭제`} onClick={() => { inputRef.current?.focus(); history.remove(term) }}>
              <Icon svg={<IconXmarkLine />} />
            </Button>} />)}
          </List> : <p className="community-recent-searches-empty">최근 검색어가 없어요.</p>}
        </Popover.Body>
      </Popover.Content>
    </Popover.Positioner>}
  </Popover.Root></div>
}
