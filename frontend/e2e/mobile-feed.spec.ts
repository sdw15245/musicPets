import { expect, test } from './test'
import type { Page } from '@playwright/test'
import { mockPlayers, signedInPreview } from './community-fixture'
import { sampleTracks } from './community-data'

test.use({ viewport: { width: 430, height: 932 }, hasTouch: true, isMobile: true })
test.beforeEach(async ({ page }) => {
  await signedInPreview(page)
  await mockPlayers(page)
  await page.goto('/community')
  await expect(page.getByRole('article').first()).toBeVisible()
})

test('the compact mobile toolbar keeps filters, sort and search reachable', async ({ page }, info) => {
  const sort = page.getByRole('button', { name: /^정렬: / })
  // Phones show the pet filter as a SEED Segmented Control on its own row, sort and search below it.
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
    for (const box of controls.slice(1)) expect(box!.height).toBeGreaterThanOrEqual(44)
    // SEED's segments keep their own height, above the 24px minimum touch area.
    const targets = await filters.locator('.seed-segmented-control__item').evaluateAll(items => items.map(item => {
      const { width, height } = item.getBoundingClientRect()
      return { width, height }
    }))
    expect(targets).toHaveLength(3)
    for (const target of targets) expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(32)
    expect(controls[0]!.x).toBeLessThanOrEqual(20)
    expect(controls[0]!.x + controls[0]!.width).toBeGreaterThanOrEqual(width - 20)
    expect(controls[1]!.y).toBeGreaterThanOrEqual(controls[0]!.y + controls[0]!.height - 1)
    expect(Math.abs(controls[1]!.y - controls[2]!.y)).toBeLessThan(5)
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
  await expect(page.getByRole('searchbox', { name: '본문 또는 태그 검색' })).toBeFocused()
})

async function touchScroll(page: Page, x: number, y: number, distance: number) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.synthesizeScrollGesture', { x, y, yDistance: -distance, gestureSourceType: 'touch', speed: 800 })
  await cdp.detach()
}

test('touching or scrolling the feed lowers the search keyboard; the field and recent searches keep it', async ({ page }) => {
  await page.getByRole('button', { name: '검색 열기', exact: true }).tap()
  const input = page.getByRole('searchbox', { name: '본문 또는 태그 검색' })
  const history = page.getByRole('dialog', { name: '최근 검색어', exact: true })
  await expect(input).toBeFocused()
  await input.fill('산책')
  await input.press('Enter')
  await expect(page.getByRole('article')).toHaveCount(2)
  await expect(input).not.toBeFocused()
  await input.tap()
  await expect(history).toBeVisible()
  await history.getByRole('button', { name: '최근 검색어 산책 삭제', exact: true }).tap()
  await expect(history).toBeVisible()
  await expect(input).toBeFocused()
  await input.fill('차분')
  await page.getByRole('button', { name: '입력한 검색어 지우기', exact: true }).tap()
  await expect(input).toBeFocused()
  // The page gutter beside the feed: plain content, not a link.
  await page.touchscreen.tap(4, 600)
  await expect(history).toBeHidden()
  await expect(input).not.toBeFocused()
  await input.tap()
  await expect(input).toBeFocused()
  await expect(history).toBeVisible()
  // Start the swipe on a post below the open panel (touches on the panel keep the keyboard up).
  const panel = (await history.boundingBox())!
  const start = { x: 215, y: Math.round(panel.y + panel.height + 80) }
  expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('article'), start)).toBe(true)
  await touchScroll(page, start.x, start.y, 300)
  await expect(input).not.toBeFocused()
})

test('scrolling track search results lowers the keyboard and keeps the dialog open', async ({ page }) => {
  await page.route('**/api/tracks/search?*', route => route.fulfill({ json: [...sampleTracks, ...sampleTracks].map((track, index) => ({ ...track, uri: `spotify:track:scroll${index}` })) }))
  await page.getByRole('button', { name: /한 곡 올리기/ }).last().tap()
  const input = page.getByRole('searchbox', { name: '곡 검색' })
  await input.tap()
  await input.fill('밤')
  await input.press('Enter')
  const results = page.getByRole('button', { name: / — / })
  await expect(results.first()).toBeVisible()
  await expect(input).not.toBeFocused()
  await input.tap()
  await expect(input).toBeFocused()
  const box = (await results.nth(1).boundingBox())!
  await touchScroll(page, box.x + box.width / 2, box.y + box.height / 2, 200)
  await expect(input).not.toBeFocused()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('all member header controls fit in one row on a 320px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const header = page.getByRole('banner')
  // Phones keep only notifications in the header; profile and logout live under the 마이 tab.
  await expect(header.getByRole('button', { name: '프로필' })).toHaveCount(0)
  const profile = header.getByRole('link', { name: /^알림/ })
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
