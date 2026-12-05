import type { AnalysisResult } from '../analysis/schemas'
import { analysisPeriodLabel } from '../analysis/analysisPeriod'
import { genreLabel } from '../analysis/genreLabels'
import { resolveCharacter } from '../../shared/characters'

/** Render only the shareable summary, without account details or private result URLs. */
export async function createResultShareImage(data: AnalysisResult): Promise<File> {
  const character = data.character
  if (!character) throw new Error('A music pet is required to share the result.')

  const styles = getComputedStyle(document.documentElement)
  const color = (role: string) => styles.getPropertyValue(`--seed-color-${role}`).trim()
  const family = styles.getPropertyValue('--seed-font-family').trim()
  const image = new Image()
  image.crossOrigin = 'anonymous'
  const catalogPet = resolveCharacter(character.slug)
  image.src = catalogPet?.imageUrl ?? character.imageUrl
  await Promise.all([
    image.decode(),
    Promise.allSettled([
      document.fonts.load(`700 80px ${family}`),
      document.fonts.load('400 58px "DNFBitBitv2"'),
    ]),
  ])

  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Unable to create the sharing image.')

  const box = (x: number, y: number, width: number, height: number, radius: number, fill: string) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.roundRect(x, y, width, height, radius)
    ctx.fill()
  }
  const text = (value: string, x: number, y: number, size: number, fill: string, weight = 400, maxWidth = 960) => {
    ctx.font = `${weight} ${size}px ${family}`
    ctx.fillStyle = fill
    ctx.fillText(value, x, y, maxWidth)
  }
  const ink = color('fg-neutral')
  const muted = color('fg-neutral-muted')
  const weak = color('bg-neutral-weak')
  // Read the pet's stage and accent from the same tokens the screens use (pet-themes.css).
  const probe = document.createElement('div')
  probe.dataset.pet = character.slug
  probe.hidden = true
  document.body.append(probe)
  const petStyles = getComputedStyle(probe)
  const pet = (name: string, fallback: string) => petStyles.getPropertyValue(`--pet-${name}`).trim() || fallback
  const stageTop = pet('stage-top', weak), stage = pet('stage', weak), stageFloor = pet('stage-floor', weak), accent = pet('accent', ink)
  probe.remove()
  const stageHeight = 926
  const gutter = 60
  const textWidth = canvas.width - gutter * 2
  const pale = '#ffffff'
  const backdrop = ctx.createLinearGradient(0, 0, 0, stageHeight)
  backdrop.addColorStop(0, stageTop)
  backdrop.addColorStop(0.55, stage)
  backdrop.addColorStop(1, stageFloor)
  ctx.fillStyle = backdrop
  ctx.fillRect(0, 0, canvas.width, stageHeight)

  // Feather the studio portrait on its own layer so the side walls meet its photographed backdrop.
  const portrait = document.createElement('canvas')
  const scale = Math.min(960 / image.naturalWidth, 834 / image.naturalHeight)
  portrait.width = Math.max(1, Math.round(image.naturalWidth * scale))
  portrait.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const layer = portrait.getContext('2d')
  if (!layer) throw new Error('Unable to render the pet portrait.')
  layer.drawImage(image, 0, 0, portrait.width, portrait.height)
  layer.globalCompositeOperation = 'destination-in'
  for (const fade of [layer.createLinearGradient(0, 0, portrait.width, 0), layer.createLinearGradient(0, 0, 0, portrait.height)]) {
    fade.addColorStop(0, 'transparent')
    fade.addColorStop(0.08, '#000')
    fade.addColorStop(0.94, '#000')
    fade.addColorStop(1, 'transparent')
    layer.fillStyle = fade
    layer.fillRect(0, 0, portrait.width, portrait.height)
  }
  ctx.drawImage(portrait, (canvas.width - portrait.width) / 2, stageHeight - 72 - portrait.height)

  const scrim = ctx.createLinearGradient(0, 0, 0, stageHeight)
  scrim.addColorStop(0, 'rgba(12,16,21,.58)')
  scrim.addColorStop(0.16, 'transparent')
  scrim.addColorStop(0.64, 'transparent')
  scrim.addColorStop(1, 'rgba(12,16,21,.82)')
  ctx.fillStyle = scrim
  ctx.fillRect(0, 0, canvas.width, stageHeight)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = pale
  ctx.font = '400 58px "DNFBitBitv2"'
  ctx.fillText('MusicPets', gutter, 72)
  ctx.textAlign = 'right'
  text(`${analysisPeriodLabel(data)} · ${data.genres.trackCount}곡`, canvas.width - gutter, 72, 39, pale, 700)
  text(`${Math.round(character.score * 100)}% 매칭`, canvas.width - gutter, stageHeight - 86, 66, pale, 700, 360)
  ctx.textAlign = 'left'
  if (catalogPet?.description) text(catalogPet.description, gutter, stageHeight - 181, 43, pale, 700)
  text(character.name, gutter, stageHeight - 86, 98, pale, 700, 570)

  ctx.fillStyle = color('bg-layer-default')
  ctx.fillRect(0, stageHeight, canvas.width, canvas.height - stageHeight)
  const genres = Object.entries(data.genres.vector).filter(([, ratio]) => ratio > 0).sort((a, b) => b[1] - a[1]).slice(0, 3)
  const gap = 38
  const cellWidth = (textWidth - 2 * gap) / 3
  genres.forEach(([genre, ratio], index) => {
    const x = gutter + index * (cellWidth + gap)
    ctx.textAlign = 'left'
    text(genreLabel(genre), x, 999, 40, ink, 700, cellWidth - 105)
    ctx.textAlign = 'right'
    text(`${Math.round(ratio * 100)}%`, x + cellWidth, 999, 39, muted, 700, 98)
    box(x, 1040, cellWidth, 13, 6, weak)
    box(x, 1040, cellWidth * Math.min(ratio, 1), 13, 6, accent)
  })
  ctx.textAlign = 'left'
  // Use the saved interpretation, including old results; never invent a new story on share.
  const comment = (!data.profilePending && data.profile?.comment.trim())
    || '분석한 장르 비중을 비교해 만난 음악 펫이에요.'
  const commentSize = 38
  ctx.font = `400 ${commentSize}px ${family}`
  const lines: string[] = []
  let line = ''
  for (const char of comment.replace(/\s+/g, ' ').trim()) {
    const candidate = line + char
    if (line && ctx.measureText(candidate).width > textWidth) {
      const space = candidate.lastIndexOf(' ')
      // Keep Korean words together; split only words wider than the whole line.
      lines.push((space > 0 ? candidate.slice(0, space) : line).trim())
      line = space > 0 ? candidate.slice(space + 1) : char
    } else line = candidate
  }
  if (line.trim()) lines.push(line.trim())
  const maxLines = 5
  if (lines.length > maxLines) {
    let last = lines[maxLines - 1]
    while (ctx.measureText(last + '…').width > textWidth) last = Array.from(last).slice(0, -1).join('')
    lines[maxLines - 1] = last.trimEnd() + '…'
  }
  const firstLineY = genres.length ? 1110 : 1000
  lines.slice(0, maxLines).forEach((value, index) => text(value, gutter, firstLineY + index * 49, commentSize, ink))

  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
    value => value ? resolve(value) : reject(new Error('Unable to export the sharing image.')), 'image/png',
  ))
  const slug = character.slug.replace(/[^a-z0-9-]/gi, '') || 'result'
  return new File([blob], `musicpets-${slug}.png`, { type: 'image/png' })
}
