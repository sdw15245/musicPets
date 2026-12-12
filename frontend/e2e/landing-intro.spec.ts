import { expect, test } from './test'

test('the introduction keeps its position while the preview loads and when reloading mid-page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let finishRefresh!: () => void
  const pending = new Promise<void>(resolve => { finishRefresh = resolve })
  await page.route('**/api/auth/refresh', async route => {
    await pending
    await route.fallback()
  })
  await page.goto('/')
  await expect(page.locator('.taste-preview-placeholder')).toBeVisible()
  const title = page.locator('#intro h2')
  const titleTop = () => title.evaluate(element => element.getBoundingClientRect().top)
  const pendingTop = await titleTop()
  finishRefresh()
  await expect(page.locator('.preview-pager')).toBeVisible()
  expect(Math.abs(await titleTop() - pendingTop)).toBeLessThan(1)

  // Measure the position the reload must return to once the first visit's font is in place: arriving later, it would
  // move this view (and the position saved on leaving) through the same scroll anchoring.
  await page.evaluate(() => document.fonts.ready)
  await title.evaluate(element => element.scrollIntoView({ behavior: 'instant', block: 'center' }))
  const restoredTop = await titleTop()
  // The web font arriving after the restore shifts the hero text near the top of the viewport by a few pixels, and
  // scroll anchoring follows it. Hold the font back on the reload so it always arrives late, and check the position
  // once it has been applied.
  await page.route(/pretendard.*\.woff2/i, async route => {
    await new Promise(resolve => setTimeout(resolve, 600))
    await route.continue()
  })
  await page.reload()
  await expect(page.locator('.how-step').first()).toHaveCSS('opacity', '1')
  await expect(page.locator('.how-step').first()).toHaveCSS('animation-name', 'none')
  await page.evaluate(() => document.fonts.ready)
  await expect.poll(async () => Math.abs(await titleTop() - restoredTop)).toBeLessThan(1)
})

for (const hasTouch of [true, false]) {
  test.describe(hasTouch ? 'touch tablet' : 'desktop', () => {
    test.use({ hasTouch })
    test('landing genre chips follow the displayed pet on wide and compact screens', async ({ page }) => {
      await page.setViewportSize({ width: 1366, height: 1024 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/')
      const chips = page.locator('.hero-genre-chips')
      await expect(page.getByRole('list', { name: '대표 장르' })).toBeVisible()
      const badges = chips.locator('.hero-genre-chip')
      const preview = page.locator('.taste-preview')
      const genres = preview.locator('.preview-genres li > span:first-child')
      await expect(preview.getByRole('heading', { name: '리토' })).toBeVisible()
      for (const width of [1366, 1024, 834, 768]) {
        await page.setViewportSize({ width, height: 1024 })
        await expect(chips).toBeVisible()
        await expect(genres).toHaveCount(3)
        await expect(badges).toHaveCount(2)
        await expect(badges).toHaveText((await genres.allTextContents()).slice(0, 2))
      }
      await preview.getByRole('button', { name: '다음 펫 보기' }).click()
      await expect(preview.getByRole('heading', { name: '멜로' })).toBeVisible()
      await expect(badges).toHaveText((await genres.allTextContents()).slice(0, 2))
      await page.setViewportSize({ width: 390, height: 844 })
      await expect(chips).toBeHidden()
    })
  })
}

test('genre badges and equalizers follow playback and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const badge = page.locator('.hero-genre-chip').first()
  const bar = badge.locator('svg path').first()
  for (const element of [badge, bar]) {
    await expect(element).not.toHaveCSS('animation-name', 'none')
    await expect(element).toHaveCSS('animation-play-state', /^running(, running)*$/)
  }
  await page.getByRole('button', { name: '자동 전환 멈추기' }).click()
  await page.mouse.move(0, 0)
  for (const element of [badge, bar]) {
    await expect(element).toHaveCSS('animation-play-state', /^paused(, paused)*$/)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const element of [badge, bar]) {
    await expect(element).toHaveCSS('animation-name', 'none')
  }
})

test('landing navigation reaches the original introduction without a pinned scroll sequence', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: '이용 방법', exact: true }).click()
  await expect(page.getByRole('heading', { name: /듣던 음악으로\s*나의 펫을 찾는 방법/ })).toBeInViewport()
  const flow = page.getByRole('list', { name: '음악 펫을 만나는 과정' })
  await expect(flow.locator(':scope > li')).toHaveCount(3)
  await expect(page.locator('.scroll-intro')).toHaveCount(0)
  await page.getByRole('button', { name: '캐릭터', exact: true }).click()
  await expect(page.getByRole('heading', { name: '어떤 펫을 만나게 될까요?' })).toBeInViewport()
})

test('the narrow landing keeps analysis, carousel and navigation available', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByRole('banner').getByRole('link', { name: '로그인', exact: true })).toBeInViewport()
  await expect(page.locator('.music-hero-actions').getByRole('link', { name: '내 음악 취향 분석하기' })).toHaveAttribute('href', '/analyze')
  const preview = page.getByRole('region', { name: '음악 펫 결과 예시' })
  await preview.getByRole('button', { name: '다음 펫 보기' }).click()
  await expect(preview.getByRole('img', { name: '멜로', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
