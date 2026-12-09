import { expect, test } from './test'
import { mockPlayers, signedInPreview } from './community-fixture'
import { mockAuth } from './auth-fixture'

test.beforeEach(async ({ page }) => {
  await mockPlayers(page)
  await page.route('**/api/analysis/latest', route => route.fulfill({ status: 204 }))
})

test('public feed only reads the posts API', async ({ page }, testInfo) => {
  const apiCalls: string[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/auth/')) apiCalls.push(request.url())
  })
  await page.goto('/community')
  await expect(page.getByRole('heading', { name: '오늘, 어떤 음악 들었어요?' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^(보관한 음악|내가 공유한 곡)$/ })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('community-desktop.png'), fullPage: true })
  // Guests see how to unlock pet filters instead of disabled chips.
  await expect(page.getByRole('radiogroup', { name: '취향 필터' })).toHaveCount(0)
  await expect(page.getByText('로그인하고 분석하면 펫별로 음악을 둘러볼 수 있어요.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '오늘의 한 곡 올리기' }).click()
  await expect(page.getByRole('alertdialog')).toContainText('로그인하고 함께해요')
  await page.getByRole('button', { name: '계속 둘러보기' }).click()
  await page.getByRole('button', { name: '공감 24', exact: true }).first().click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  expect(apiCalls.length).toBeGreaterThan(0)
  expect(apiCalls.every(url => new URL(url).pathname === '/api/posts')).toBe(true)
})

test('a guest on a post page gets the same sign-in prompt for likes and comments without leaving', async ({ page }) => {
  await page.goto('/community/posts/1')
  const post = page.getByRole('article', { name: '초록밤의 음악 공유' })
  await post.getByRole('button', { name: '공감 24', exact: true }).click()
  const prompt = page.getByRole('alertdialog')
  await expect(prompt).toContainText('로그인하고 함께해요')
  await expect(page).toHaveURL(/\/community\/posts\/1$/)
  await expect(prompt.getByRole('link', { name: 'Spotify 연결하기' })).toHaveAttribute('href', `/login?next=${encodeURIComponent('/community/posts/1')}`)
  await prompt.getByRole('button', { name: '계속 둘러보기' }).click()
  await expect(prompt).toHaveCount(0)
  await post.getByRole('button', { name: '로그인하고 댓글 남기기' }).click()
  await expect(page.getByRole('alertdialog')).toContainText('로그인하고 함께해요')
  await expect(page).toHaveURL(/\/community\/posts\/1$/)
})

test('selecting a song and sharing persists through the API and the author can delete it', async ({ page }) => {
  await signedInPreview(page)
  await page.goto('/community')
  await page.getByRole('button', { name: '오늘의 한 곡 올리기', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('searchbox', { name: '곡 검색' }).fill('seasons')
  await dialog.getByRole('button', { name: '검색', exact: true }).click()
  await dialog.getByRole('button', { name: 'seasons — wave to earth' }).click()
  await dialog.getByRole('textbox', { name: '이 곡을 나누고 싶은 이유' }).fill('   ')
  await expect(dialog.getByRole('button', { name: '공유하기', exact: true })).toBeDisabled()
  await dialog.getByRole('textbox', { name: '이 곡을 나누고 싶은 이유' }).fill('비 오는 날 함께 듣고 싶은 노래예요.')
  await dialog.getByRole('button', { name: '공유하기', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('article').first()).toContainText('비 오는 날 함께 듣고 싶은 노래예요.')
  await page.reload()
  const post = page.getByRole('article').filter({ hasText: '비 오는 날 함께 듣고 싶은 노래예요.' })
  await expect(post).toBeVisible()
  await post.getByRole('button', { name: '내 글 삭제' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: '삭제하기' }).click()
  await expect(post).toHaveCount(0)
})


test('composer is keyboard accessible and community fits a mobile screen', async ({ page }, testInfo) => {
  await signedInPreview(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/community')
  await page.getByRole('button', { name: '오늘의 한 곡 올리기', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '오늘의 한 곡 올리기', exact: true })).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('community-mobile.png'), fullPage: true })
})

test('an analysis links to the matching pet community without rerunning', async ({ page }) => {
  await page.route('**/api/me', route => route.fulfill({ json: { id: 1, spotifyId: 'music-friend', displayName: '음악 친구', email: '', analyzedPet: 'pip' } }))
  await mockAuth(page, 'test-access')
  let calls = 0
  await page.route('**/api/analysis', route => {
    calls++
    return route.fulfill({ json: {
      id: 'community-analysis', analyzedAt: '2026-09-30T00:00:00Z',
      genres: { vector: { pop: 1 }, unmappedTags: [], tagCount: 1, trackCount: 1 },
      character: { slug: 'pip', name: '루바', description: '신난 장난꾸러기', imageUrl: '/characters/pip.png', score: 0.9 },
      profile: { mainstream: 60, obscurity: 40, comment: '경쾌한 음악 취향' },
      recommendedArtists: [],
      recommendationsAvailable: true, warnings: [],
    } })
  })
  await page.goto('/analyze')
  await expect(page).toHaveURL(/\/result$/)
  const community = page.getByRole('link', { name: '같은 펫의 음악 보기' })
  await expect(community).toHaveAttribute('href', '/community?pet=pip')
  await community.click()
  await expect(page).toHaveURL(/\/community\?.*pet=pip/)
  expect(calls).toBe(1)
})

test('obsolete preview storage and saved URLs do not affect the server feed', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('community-preview', '{broken-json'))
  await signedInPreview(page)
  await page.goto('/community?view=saved')
  await expect(page.getByRole('heading', { name: '오늘, 어떤 음악 들었어요?' })).toBeVisible()
  await expect(page.getByRole('button', { name: /스크랩/ })).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('article').filter({ hasText: '초록밤' })).toBeVisible()
})
