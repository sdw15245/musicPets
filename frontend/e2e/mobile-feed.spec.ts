import { expect, test } from './test'
import { mockPlayers, signedInPreview } from './community-fixture'

test.use({ viewport: { width: 430, height: 932 }, hasTouch: true, isMobile: true })
test.beforeEach(async ({ page }) => {
  await signedInPreview(page)
  await mockPlayers(page)
  await page.goto('/community')
  await expect(page.getByRole('article').first()).toBeVisible()
})

test('the compact mobile toolbar keeps filters, sort and search reachable', async ({ page }, info) => {
  const sort = page.getByRole('button', { name: /^정렬: / })
  const filters = page.getByRole('radiogroup', { name: '취향 필터' })
  const search = page.getByRole('button', { name: '검색 열기' })
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(sort).toBeVisible()
    const compose = page.getByRole('button', { name: /한 곡 올리기/ })
    await expect(compose).toHaveCount(1)
    await expect(compose).toBeInViewport()
    const tabs = await page.getByRole('navigation', { name: '메인 메뉴' }).boundingBox()
    const button = await compose.boundingBox()
    const gap = tabs!.y - button!.y - button!.height
    expect(gap).toBeGreaterThanOrEqual(0)
    expect(gap).toBeLessThan(32)
    const controls = await Promise.all([filters, sort, search].map(control => control.boundingBox()))
    for (const box of controls) expect(box!.height).toBeGreaterThanOrEqual(44)
    const targets = await filters.locator('label').evaluateAll(labels => labels.map(label => {
      const { width, height, y } = label.getBoundingClientRect()
      return { width, height, y }
    }))
    expect(targets).toHaveLength(3)
    for (const target of targets) {
      expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(44)
      expect(Math.abs(target.y - controls[1]!.y)).toBeLessThan(5)
    }
    expect(Math.abs(controls[0]!.y - controls[2]!.y)).toBeLessThan(5)
    expect(controls[1]!.x).toBeGreaterThanOrEqual(controls[0]!.x + controls[0]!.width - 1)
    expect(controls[2]!.x + controls[2]!.width).toBeLessThanOrEqual(width)
    await page.screenshot({ path: info.outputPath(`community-${width}.png`) })
  }
  for (const [name, top] of [['인기순', 0], ['최신순', 48]] as const) {
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), top)
    const movement = await page.evaluateHandle(() => {
      const positions: number[] = []
      const record = () => positions.push(window.scrollY)
      window.addEventListener('scroll', record)
      return () => {
        window.removeEventListener('scroll', record)
        return [...positions, window.scrollY]
      }
    })
    await sort.tap()
    await page.getByRole('menuitem', { name, exact: true }).tap()
    await expect(sort).toHaveAccessibleName(`정렬: ${name}`)
    await expect(page).toHaveURL(url => url.searchParams.get('sort') === (name === '인기순' ? 'popular' : null))
    await expect(page.getByRole('menu')).toBeHidden()
    await expect(sort).toBeFocused()
    expect([...new Set(await movement.evaluate(finish => finish()))]).toEqual([top])
    await movement.dispose()
  }
  await search.tap()
  await expect(page.getByRole('textbox', { name: '본문 또는 태그 검색' })).toBeFocused()
})

test('all member header controls fit in one row on a 320px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const header = page.getByRole('banner')
  const profile = header.getByRole('button', { name: '프로필' })
  await expect(profile).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const logo = await header.getByRole('link', { name: 'MusicPets' }).boundingBox()
  const button = await profile.boundingBox()
  expect(button!.y).toBeLessThan(logo!.y + logo!.height)
  expect(button!.x + button!.width).toBeLessThanOrEqual(320)
})

test('mobile feed captions open the detail, with independent reactions and desktop text', async ({ page }) => {
  const card = page.getByRole('article').first()
  const caption = card.locator('.post-caption')
  const text = await caption.innerText()
  const link = card.getByRole('link', { name: text, exact: true })
  await expect(link).toHaveAttribute('href', '/community/posts/1')
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await card.getByRole('button', { name: '공감 24' }).tap()
  await expect(card.getByRole('button', { name: '공감 25' })).toHaveAttribute('aria-pressed', 'true')
  await card.getByRole('button', { name: '댓글 0개' }).tap()
  await expect(card.getByRole('button', { name: '댓글 0개' })).toHaveAttribute('aria-expanded', 'true')
  await link.tap()
  await expect(page).toHaveURL(/\/community\/posts\/1$/)
  await expect(caption).toHaveText(text)
  await expect(link).toHaveCount(0)
  await page.goBack()
  await page.setViewportSize({ width: 1280, height: 900 })
  await expect(caption).toHaveText(text)
  await expect(link).toHaveCount(0)
  await expect(card.getByRole('link', { name: '글 보기' })).toBeVisible()
})
