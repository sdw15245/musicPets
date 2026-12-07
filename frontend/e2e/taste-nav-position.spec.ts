import { expect, test } from './test'
import { signedInPreview } from './community-fixture'

for (const width of [390, 834, 1440]) {
  test(`taste tabs keep the same bounds across pages at ${width}px`, async ({ page }) => {
    await signedInPreview(page)
    await page.route('**/api/analysis/history', route => route.fulfill({ json: [] }))
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/result')
    const tabs = page.getByRole('navigation', { name: '내 취향 메뉴' })
    await expect(tabs).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const bounds = () => tabs.getByRole('link').evaluateAll(links => links.map(link => {
      const { x, y, width, height } = link.getBoundingClientRect()
      return [x, y, width, height]
    }))
    const initial = await bounds()
    for (const name of ['분석 기록', '만난 펫', '최근 결과']) {
      const link = tabs.getByRole('link', { name })
      await link.click()
      await expect(link).toHaveAttribute('aria-current', 'page')
      expect(await bounds()).toEqual(initial)
    }
  })
}
