import { RadioChipGroup, RadioChip, RadioChipLabel } from '../../shared/components/ui/RadioChip'
import { SegmentedControl, SegmentedControlItem } from 'seed-design/ui/segmented-control'
import type { PetFilter } from './useFeedParams'

interface Props {
  mobile: boolean
  signedIn: boolean
  canFilter: boolean
  requestedPetName?: string
  value: PetFilter
  onChange: (value: PetFilter) => void
}

export default function FeedPetFilter({ mobile, signedIn, canFilter, requestedPetName, value, onChange }: Props) {
  if (!canFilter) {
    if (mobile && !signedIn) return null
    return <p className="community-feed-filters community-filter-locked">
      {signedIn ? '음악 취향을 분석하면 펫별로 음악을 둘러볼 수 있어요.' : '로그인하고 분석하면 펫별로 음악을 둘러볼 수 있어요.'}
    </p>
  }

  const samePetLabel = requestedPetName ? `${requestedPetName}의 음악` : '나와 같은 펫'
  const select = (next: string) => onChange(next as PetFilter)
  if (mobile) return <SegmentedControl className="community-filter-segments" aria-label="취향 필터" value={value} onValueChange={select}>
    <SegmentedControlItem value="all" inputProps={{ 'aria-label': '전체 음악' }}>전체</SegmentedControlItem>
    <SegmentedControlItem value="same" inputProps={{ 'aria-label': samePetLabel }}>{requestedPetName ?? '같은 펫'}</SegmentedControlItem>
    <SegmentedControlItem value="other">다른 펫</SegmentedControlItem>
  </SegmentedControl>

  return <RadioChipGroup className="community-feed-filters" aria-label="취향 필터" value={value} onValueChange={select}>
    <RadioChip variant="outlineWeak" value="all"><RadioChipLabel>전체 음악</RadioChipLabel></RadioChip>
    <RadioChip variant="outlineWeak" value="same"><RadioChipLabel>{samePetLabel}</RadioChipLabel></RadioChip>
    <RadioChip variant="outlineWeak" value="other"><RadioChipLabel>다른 펫</RadioChipLabel></RadioChip>
  </RadioChipGroup>
}
