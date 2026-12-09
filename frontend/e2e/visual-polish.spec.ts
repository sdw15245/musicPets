import { expect, test } from './test'
import { mockPlayers, signedInPreview } from './community-fixture'

for (const member of [false, true]) {
  test(`mobile feed has one persistent composer and right-aligned tools (${member ? 'member' : 'guest'})`, async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 })
    if (member) await signedInPreview(page)
    await mockPlayers(page)
    await page.goto('/community')
    await expect(page.getByRole('article').first()).toBeVisible()
    const floating = page.getByRole('button', { name: /한 곡 올리기/ })
    await expect(floating).toHaveCount(1)
    await expect(floating).toBeInViewport()
    await expect(page.getByText('로그인하고 분석하면 펫별로 음악을 둘러볼 수 있어요.')).toBeHidden()
    const sort = await page.getByRole('button', { name: /^정렬: / }).boundingBox()
    const search = await page.getByRole('button', { name: '검색 열기' }).boundingBox()
    expect(search!.x + search!.width).toBeGreaterThanOrEqual(370)
    expect(search!.x - sort!.x - sort!.width).toBeLessThan(12)
    await page.screenshot({ path: info.outputPath(member ? 'member.png' : 'guest.png'), animations: 'disabled' })
    const initial = await floating.boundingBox()
    await page.evaluate(() => window.scrollTo({ top: 650, behavior: 'instant' }))
    await expect(floating).toBeInViewport()
    expect((await floating.boundingBox())!.y).toBe(initial!.y)
    await floating.click()
    const dialog = page.getByRole(member ? 'dialog' : 'alertdialog')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(floating).toBeFocused()
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(page.getByRole('main').getByRole('button', { name: '오늘의 한 곡 올리기' })).toBeInViewport()
    await expect(page.locator('.community-compose-fab')).toBeHidden()
  })
}

for (const width of [1440, 834, 390]) {
  test(`feed tools return below the header on upward scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await mockPlayers(page)
    await page.goto('/community')
    await expect(page.getByRole('article').first()).toBeVisible()
    const tools = page.locator('.community-filterbar')
    const header = page.getByRole('banner')
    const scroll = (dy: number) => page.evaluate(delta => window.scrollBy({ top: delta, behavior: 'instant' }), dy)
    const offset = () => tools.evaluate(el => el.getBoundingClientRect().top - document.querySelector('header')!.getBoundingClientRect().bottom)
    // A late web font rewraps the captions above, and the browser pulls the scroll up to match: that would read as an
    // upward scroll. Scroll only once the text has settled.
    await page.evaluate(() => document.fonts.ready)
    await scroll(680)
    await expect(tools).not.toBeInViewport()
    await expect(page.locator('.community-petcard')).not.toBeInViewport()
    await scroll(-12)
    await expect(tools).not.toBeInViewport()
    await scroll(-20)
    await expect.poll(offset).toBeCloseTo(0, 0)
    await page.getByRole('button', { name: /^정렬:/ }).click()
    await scroll(80)
    await expect.poll(offset).toBeCloseTo(0, 0)
    await page.keyboard.press('Escape')
    await header.click({ position: { x: 1, y: 1 } })
    if (width === 1440) {
      await tools.getByRole('searchbox').focus()
      await scroll(40)
      await expect.poll(offset).toBeCloseTo(0, 0)
      await header.click({ position: { x: 1, y: 1 } })
    }
    await scroll(80)
    await expect(tools).not.toBeInViewport()
  })
}

for (const width of [390, 834, 1440]) {
  test(`personal feed card stays alongside posts and filters keep their position at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await signedInPreview(page, 'sulk-cat')
    await mockPlayers(page)
    await page.goto('/community')
    const bar = page.locator('.community-filterbar')
    const card = page.locator('.community-petcard')
    await expect(page.getByRole('article').first()).toBeVisible()
    // The browser sends one scroll event per frame, so jumps made in the same frame would merge into one event and the
    // feed would never see the downward scroll before the upward one. Wait a frame after each jump.
    const scroll = (top: number, relative = false) => page.evaluate(([y, by]) => new Promise<void>(resolve => {
      window[by ? 'scrollBy' : 'scrollTo']({ top: y, behavior: 'instant' })
      requestAnimationFrame(() => resolve())
    }), [top, relative] as const)
    for (const top of [320, 680]) {
      await scroll(top)
      if (width >= 768) {
        await expect(card).toBeInViewport({ ratio: 1 })
        const gap = () => card.evaluate(el => el.getBoundingClientRect().top - document.querySelector('header')!.getBoundingClientRect().bottom)
        await expect.poll(gap).toBeCloseTo(12, 0)
      } else await expect(card).toBeHidden()
    }
    await scroll(-32, true)
    await expect(bar).toBeInViewport()
    if (width >= 768) await expect(card).toBeInViewport({ ratio: 1 })
    else await expect(card).toBeHidden()
    // Phones show the filter as a Segmented Control, wider screens as chips; both are radio groups.
    const items = width < 768 ? bar.locator('.seed-segmented-control__item') : bar.locator('.seed-chip__root')
    const bounds = () => items.evaluateAll(elements => elements.map(el => {
      const { x, y, width } = el.getBoundingClientRect()
      return [x, y, width]
    }))
    const initial = await bounds()
    for (const index of [1, 2, 0]) {
      await items.nth(index).click()
      await expect(bar.getByRole('radio').nth(index)).toBeChecked()
      expect(await bounds()).toEqual(initial)
    }
  })
}

test('visitors see undiscovered pets desaturated while detailed stories stay locked', async ({ page }) => {
  await page.goto('/')
  const card = page.getByRole('button', { name: '멜로 자세히 보기', exact: true })
  await card.scrollIntoViewIfNeeded()
  await expect(card.getByRole('img', { name: '멜로', exact: true })).toBeVisible()
  await expect(card.locator('img')).toHaveCSS('filter', /grayscale/)
  await expect(card).not.toContainText('꽂힌 후렴은 무한 반복')
  await card.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('img', { name: '멜로', exact: true })).toBeVisible()
  await expect(dialog).toContainText('펫을 만나면 이야기가 열려요.')
  await expect(dialog).not.toContainText('잠깐, 여기 한 번만 더.')
})
