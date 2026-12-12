import { expect, test } from './test'
import { signedInPreview } from './community-fixture'

const record = (id: string, date: string, vector: Record<string, number>, name = '멜로') => ({
  id, analyzedAt: date, genres: { vector, tagCount: 10, trackCount: 10, unmappedTags: [] },
  character: { slug: name === '리프' ? 'yuze' : name === '루바' ? 'pip' : 'mochi', name, description: '나를 닮은 펫', imageUrl: '/characters/mochi.png', score: .8 },
  profile: { mainstream: 50, obscurity: 50, comment: '저장된 취향 해설' },
  recommendedArtists: [], recommendationsAvailable: true, warnings: [],
})
const records = [
  record('new', '2026-11-04T07:52:00Z', { indie: .384, 'r-and-b': .227, 'hip-hop': .226, rock: .066, 'k-pop': .0554, pop: .039, folk: .004 }),
  record('old', '2026-11-02T21:47:00Z', { indie: .532, 'r-and-b': .176, 'hip-hop': .125, rock: .076, 'k-pop': .0516, pop: .036, folk: .003 }, '리프'),
  record('older', '2026-10-01T00:00:00Z', { indie: .2, jazz: .8 }, '루바'),
]

test('latest and historical results place notices by type even when messages change', async ({ page }) => {
  await signedInPreview(page)
  const coverage = '열 곡 중 다섯 곡으로 계산했어요.'
  const overview = 'Last.fm 청취자 수 안내와 별개인 분석 알림이에요.'
  const json = { ...records[0], warnings: ['이전 버전의 안내'], notices: [
    { type: 'POPULARITY', message: coverage }, { type: 'GENERAL', message: overview },
  ] }
  await page.route('**/api/analysis/latest', route => route.fulfill({ json }))
  await page.route('**/api/analysis/history/new', route => route.fulfill({ json }))
  await page.route('**/api/analysis/history', route => route.fulfill({ json: [json] }))
  for (const path of ['/result', '/history/new']) {
    await page.goto(path)
    await expect(page.locator('.popularity-coverage')).toHaveText(coverage)
    await expect(page.locator('.analysis-notices')).toContainText(overview)
    await expect(page.getByText('이전 버전의 안내')).toHaveCount(0)
  }
})

test('rounding at half a tenth agrees across the result and history comparison', async ({ page }) => {
  await signedInPreview(page)
  const pair = [
    record('new', '2026-11-04T07:52:00Z', { pop: .0535, rock: .9465 }),
    record('old', '2026-11-02T21:47:00Z', { pop: .053, rock: .947 }),
  ]
  await page.route('**/api/analysis/latest', route => route.fulfill({ json: pair[0] }))
  await page.route('**/api/analysis/history', route => route.fulfill({ json: pair }))
  await page.goto('/result')
  const genres = page.getByRole('region', { name: '청취 기록의 장르 분석' })
  await expect(genres.getByRole('button').filter({ hasText: '팝' })).toHaveText('팝5.4%+0.1%p')
  await page.goto('/history')
  await page.getByRole('button', { name: '취향 비교하기' }).click()
  const pop = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: '팝', exact: true }) })
  await expect(pop).toContainText('이전 5.3%, 최근 5.4%')
  await expect(pop).toContainText('+0.1%p')
})

test('comparison shows dated pairs, consistent rounded differences, and switches previous records', async ({ page }, info) => {
  await signedInPreview(page)
  await page.route('**/api/analysis/history', route => route.fulfill({ json: records }))
  await page.goto('/history')
  await page.getByRole('button', { name: '취향 비교하기' }).click()
  const comparison = page.getByRole('region', { name: '취향 변화', exact: true })
  // SEED Select: a combobox trigger that opens a listbox of the earlier records.
  const select = comparison.getByRole('combobox', { name: '이전 기록', exact: true })
  const options = page.getByRole('listbox').getByRole('option')
  const choose = async (index: number) => {
    await select.click()
    await options.nth(index).click()
    await expect(page.getByRole('listbox')).toBeHidden()
  }
  await select.click()
  await expect(options).toHaveCount(2)
  await expect(options.first()).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Escape')
  await expect(select).toBeFocused()
  await expect(comparison.getByText('인디 비중이 가장 크게 줄었어요.')).toBeVisible()
  await expect(comparison.getByRole('list', { name: '장르 비중 변화' }).getByRole('listitem')).toHaveCount(3)
  await comparison.getByRole('button', { name: '장르 비교 더 보기' }).click()
  await expect(comparison.getByRole('list', { name: '장르 비중 변화' }).getByRole('listitem')).toHaveCount(5)
  const kpop = comparison.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'K-Pop', exact: true }) })
  await expect(kpop).toContainText('이전 5.2%')
  await expect(kpop).toContainText('최근 5.5%')
  await expect(kpop).toContainText('+0.3%p')
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await page.screenshot({ path: info.outputPath('comparison-desktop.png'), fullPage: true })
  await choose(1)
  await expect(comparison.getByText('재즈 비중이 가장 크게 줄었어요.')).toBeVisible()
  await expect(comparison).toContainText('루바')
  await choose(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await page.screenshot({ path: info.outputPath('comparison-mobile.png'), fullPage: true })
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.addStyleTag({ content: 'html { font-size: 150%; }' })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('comparison does not headline genre shifts too small to mean a change', async ({ page }) => {
  await signedInPreview(page)
  await page.route('**/api/analysis/history', route => route.fulfill({ json: [
    record('new', '2026-11-04T07:52:00Z', { rock: .079, folk: .045, pop: .876 }),
    record('old', '2026-11-02T21:47:00Z', { rock: .078, folk: .046, pop: .876 }),
  ] }))
  await page.goto('/history')
  await page.getByRole('button', { name: '취향 비교하기' }).click()
  const comparison = page.getByRole('region', { name: '취향 변화', exact: true })
  await expect(comparison.getByText('장르 비중이 거의 그대로예요.')).toBeVisible()
  await expect(comparison.getByText(/가장 크게/)).toHaveCount(0)
  await expect(comparison.getByRole('list', { name: '장르 비중 변화' })).toContainText('+0.1%p')
})

test('empty recommendations can retry without a new analysis and expired seeds explain recovery', async ({ page }) => {
  await signedInPreview(page)
  let analyses = 0, retries = 0
  await page.route('**/api/analysis', route => { analyses++; return route.fulfill({ json: records[0] }) })
  await page.route('**/api/analysis/latest', route => route.fulfill({ json: { ...records[0], warnings: ['일부 곡의 청취자 수가 없어 대중성 분석에서 제외했어요.'] } }))
  await page.route('**/api/analysis/new/recommendations', route => { retries++; return route.fulfill({ status: 409, json: { message: '분석이 만료되었습니다.' } }) })
  await page.goto('/result')
  await expect(page.getByText('확인할 수 있는 곡의 Last.fm 청취자 수만 대중성 계산에 사용했어요.')).toBeVisible()
  await expect(page.locator('.analysis-notices')).toHaveCount(0)
  await page.getByRole('button', { name: '아티스트 다시 찾기' }).click()
  await expect(page.getByText('새로 분석하면 아티스트를 다시 찾을 수 있어요.')).toBeVisible()
  expect(retries).toBe(1)
  expect(analyses).toBe(0)
  await expect(page.getByRole('button', { name: '음악 취향 새로 분석하기' })).toBeVisible()
})
