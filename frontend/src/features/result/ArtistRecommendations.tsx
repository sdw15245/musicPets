import { Fragment, useState } from 'react'
import { Icon, IdentityPlaceholder, List as SeedList } from '@seed-design/react'
import { IconArrowUpRightLine } from '@karrotmarket/react-monochrome-icon'
import { ListDivider } from 'seed-design/ui/list'
import SpotifyLogo from '../../shared/components/SpotifyLogo'
import type { RecommendedArtist } from '../analysis/schemas'
import './artist-recommendations.css'

function ArtistPortrait({ artist }: { artist: RecommendedArtist }) {
  const [failed, setFailed] = useState(false)
  return <div className="artist-portrait" aria-hidden="true">
    {artist.imageUrl && !failed
      ? <img src={artist.imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} />
      : <IdentityPlaceholder.Root identity="person"><IdentityPlaceholder.Image /></IdentityPlaceholder.Root>}
  </div>
}

export default function ArtistRecommendations({ artists }: { artists: RecommendedArtist[] }) {
  if (!artists.length) return null
  // SEED List link rows: the whole row opens the artist on Spotify in a new tab (List's press area covers the suffix
  // too). The suffix carries Spotify's logo and the external-link arrow; on phones it moves under the name and reason.
  return <SeedList.Root className="artist-recommendations result-card-list" aria-label="추천 아티스트 목록" itemBorderRadius="r3">
    {artists.map((artist, index) => <Fragment key={artist.uri}>
      {index > 0 && <ListDivider inset />}
      <SeedList.Item className="artist-row">
        <SeedList.Prefix><ArtistPortrait artist={artist} /></SeedList.Prefix>
        <SeedList.Content asChild>
          <a className="artist-recommendation" href={`https://open.spotify.com/artist/${artist.uri.split(':')[2]}`} target="_blank" rel="noreferrer" aria-label={`${artist.name} Spotify에서 듣기 (새 탭)`}>
            <SeedList.Title className="result-list-title">{artist.name}</SeedList.Title>
            {artist.basedOn.length > 0 && <SeedList.Detail>{artist.basedOn.slice(0, 2).join(' · ')}와 비슷한 아티스트</SeedList.Detail>}
          </a>
        </SeedList.Content>
        <SeedList.Suffix className="artist-recommendation-link" aria-hidden="true"><SpotifyLogo /><Icon svg={<IconArrowUpRightLine />} /></SeedList.Suffix>
      </SeedList.Item>
    </Fragment>)}
  </SeedList.Root>
}
