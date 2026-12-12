import { Badge } from 'seed-design/ui/badge'
import { genreLabel } from '../analysis/genreLabels'

interface HeroGenreChipsProps {
  genres: string[]
  moving: boolean
}

const equalizer = (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M2 6.5v3" />
    <path d="M6 3v10" />
    <path d="M10 5v6" />
    <path d="M14 6.5v3" />
  </svg>
)

/** The card already exposes the same ranked genres to assistive technology. */
export default function HeroGenreChips({ genres, moving }: HeroGenreChipsProps) {
  return <div className="hero-genre-chips" aria-hidden="true" data-moving={moving || undefined}>
    {/* Keep each position moving continuously when the carousel changes its label. */}
    {genres.slice(0, 2).map((genre, rank) => (
      <Badge key={rank} className="hero-genre-chip" size="large" tone="neutral" variant="weak" prefix={equalizer}>
        {genreLabel(genre)}
      </Badge>
    ))}
  </div>
}
