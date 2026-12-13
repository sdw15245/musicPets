import { expect, test } from './test'
import { mockPlayers, signedInPreview } from './community-fixture'
import { samplePosts } from './community-data'

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await signedInPreview(page)
  await mockPlayers(page)
})

const rows = Array.from({ length: 30 }, (_, index) => ({
  ...samplePosts[0], id: String(30 - index), caption: `음악 ${30 - index}`, likes: 30 - index,
}))

test('popular feed loads near the end, retries only the failed cursor and keeps the first copy', async ({ page }) => {
  const cursor = '11,2026-10-10T13:00:00.123456Z,11'
  const reads: string[] = []
  await page.route(/\/api\/posts\?/, route => {
    const params = new URL(route.request().url()).searchParams
    if (!params.has('cursor')) return route.fulfill({ json: { items: rows.slice(0, 20), nextCursor: cursor, hasMore: true } })
    reads.push(params.get('cursor')!)
    if (reads.length === 1) return route.fulfill({ status: 503, json: {} })
    return route.fulfill({ json: { items: [{ ...rows[0], caption: '중복' }, ...rows.slice(20)], nextCursor: null, hasMore: false } })
  })
  await page.goto('/community?sort=popular')
  const cards = page.getByRole('article')
  await expect(cards).toHaveCount(20)
  expect(reads).toEqual([])
  await cards.last().scrollIntoViewIfNeeded()
  await expect(page.getByRole('alert')).toContainText('다음 음악을 불러오지 못했어요')
  await expect(cards).toHaveCount(20)
  expect(reads).toEqual([cursor])
  await page.getByRole('button', { name: '다시 불러오기' }).click()
  await expect(cards).toHaveCount(30)
  await expect(cards.first()).toContainText('음악 30')
  await expect(page.getByText('중복')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '음악 더 보기' })).toHaveCount(0)
  expect(reads).toEqual([cursor, cursor])
})

test('mobile back returns to the same song in the second batch without refetching', async ({ page }) => {
  const reads: string[] = []
  await page.route(/\/api\/posts\?/, route => {
    const cursor = new URL(route.request().url()).searchParams.get('cursor')
    reads.push(cursor ?? 'start')
    return route.fulfill({ json: cursor
      ? { items: rows.slice(20), nextCursor: null, hasMore: false }
      : { items: rows.slice(0, 20), nextCursor: '11', hasMore: true } })
  })
  await page.route('**/api/posts/6', route => route.fulfill({ json: rows[24] }))
  await page.goto('/community?q=음악')
  const cards = page.getByRole('article')
  await expect(cards).toHaveCount(20)
  // 위쪽 카드의 펼친 댓글은 상세를 다녀오면 닫히므로 문서 높이가 달라진다.
  await cards.first().getByRole('button', { name: '댓글 0개' }).click()
  await expect(cards.first().getByRole('textbox', { name: '댓글 입력' })).toBeVisible()
  await cards.last().scrollIntoViewIfNeeded()
  await expect(cards).toHaveCount(30)
  await page.evaluate(() => document.fonts.ready)
  const link = page.getByRole('link', { name: '음악 6', exact: true })
  await link.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await expect(link).toBeInViewport()
  const y = await link.evaluate(el => el.getBoundingClientRect().top)
  reads.length = 0
  await link.click()
  await expect(page).toHaveURL(/\/community\/posts\/6$/)
  await page.getByRole('button', { name: '뒤로 가기' }).click()
  await expect(cards).toHaveCount(30)
  await expect(link).toBeInViewport()
  await expect.poll(() => link.evaluate(el => el.getBoundingClientRect().top)).toBeCloseTo(y, 0)
  expect(reads).toEqual([])
})
