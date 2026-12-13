import { expect, test } from './test'
import { mockPlayers, signedInPreview } from './community-fixture'
import { samplePosts } from './community-data'

test.beforeEach(async ({ page }) => { await signedInPreview(page); await mockPlayers(page) })

test('a deleted post hides its cached content and actions after a 404', async ({ page }) => {
  const now = Date.now()
  await page.clock.setFixedTime(now)
  await page.route('**/api/posts/1', route => route.fulfill({ json: { ...samplePosts[0], id: '1', own: true } }))
  await page.goto('/community/posts/1')
  await expect(page.getByRole('button', { name: '내 글 삭제' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: '댓글 입력' })).toBeVisible()
  await page.getByRole('link', { name: '← 커뮤니티' }).click()
  await expect(page.getByRole('button', { name: '오늘의 한 곡 올리기' })).toBeVisible()

  await page.route('**/api/posts/1', route => route.fulfill({ status: 404, json: {} }))
  await page.clock.setFixedTime(now + 90_000)
  await page.goBack()
  await expect(page.getByText('글을 찾을 수 없어요')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: '댓글 입력' })).toHaveCount(0)
})

test('automatic search shows empty results and manual retry failures preserve the draft', async ({ page }) => {
  let calls = 0
  await page.route('**/api/tracks/search?*', route => {
    calls++
    return route.fulfill(calls === 1 ? { json: [] } : { status: 502, json: { message: 'failed' } })
  })
  await page.goto('/community')
  await page.getByRole('button', { name: '오늘의 한 곡 올리기' }).click()
  const input = page.getByRole('searchbox', { name: '곡 검색' })
  await input.fill('없는 곡')
  await expect(page.getByText('검색 결과가 없어요. 다른 제목이나 아티스트로 찾아보세요.')).toBeVisible()
  expect(calls).toBe(1)
  await page.getByRole('textbox', { name: '이 곡을 나누고 싶은 이유' }).fill('보존할 초안')
  await page.getByRole('button', { name: '검색', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('검색하지 못했어요')
  await expect(page.getByRole('textbox', { name: '이 곡을 나누고 싶은 이유' })).toHaveValue('보존할 초안')
})

test('failed publish keeps composer, successful retry waits for API, failed deletion keeps the post', async ({ page }, info) => {
  let writes = 0
  await page.route(/\/api\/posts$/, async route => {
    if (route.request().method() !== 'POST') return route.fallback()
    writes++
    expect(route.request().postDataJSON()).toEqual({ trackUri: 'spotify:track:5VBjyOQzqlPNgdRPMM6prF', caption: 'API 저장 테스트', tags: [] })
    if (writes === 1) return route.fulfill({ status: 500, json: { message: 'failed' } })
    return route.fallback()
  })
  await page.goto('/community')
  // This scenario exercises member publishing, after session restoration completes.
  await expect(page.getByRole('button', { name: '프로필', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: '오늘의 한 곡 올리기' }).click()
  await page.getByRole('searchbox', { name: '곡 검색' }).fill('seasons')
  await page.getByRole('button', { name: '검색', exact: true }).click()
  await page.getByRole('button', { name: 'seasons — wave to earth' }).click()
  await page.getByRole('textbox', { name: '이 곡을 나누고 싶은 이유' }).fill('API 저장 테스트')
  await page.getByRole('button', { name: '공유하기', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('저장하지 못했어요')
  await expect(page.getByRole('textbox', { name: '이 곡을 나누고 싶은 이유' })).toHaveValue('API 저장 테스트')
  await page.getByRole('button', { name: '공유하기', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  const post = page.getByRole('article').filter({ hasText: 'API 저장 테스트' })
  await expect(post).toBeVisible()
  let failDelete = true
  let releaseDelete!: () => void
  const pendingDelete = new Promise<void>(resolve => { releaseDelete = resolve })
  await page.route('**/api/posts/100', async route => {
    if (route.request().method() !== 'DELETE') return route.fallback()
    if (failDelete) return route.fulfill({ status: 500, json: {} })
    await pendingDelete
    return route.fallback()
  })
  await post.getByRole('button', { name: '내 글 삭제' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: '삭제하기' }).click()
  await expect(page.getByRole('alert')).toContainText('삭제하지 못했어요')
  const dialog = page.getByRole('alertdialog')
  await page.screenshot({ path: info.outputPath('delete-error-desktop.png') })
  await dialog.getByRole('button', { name: '닫기', exact: true }).click()
  await expect(post).toBeVisible()
  await expect(post.getByRole('button', { name: '내 글 삭제' })).toBeFocused()
  failDelete = false
  await post.getByRole('button', { name: '내 글 삭제' }).click()
  await dialog.getByRole('button', { name: '삭제하기' }).click()
  await expect(dialog.getByRole('button', { name: /삭제하기$/ })).toBeDisabled()
  await expect(dialog.getByRole('button', { name: '닫기', exact: true })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  releaseDelete()
  await expect(dialog).toHaveCount(0)
  await expect(post).toHaveCount(0)
  await expect(page.getByText('공유한 글을 삭제했어요', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('community-preview') ?? '{"state":{"sessions":{}}}').state.sessions)).toEqual({})
})

test('feed distinguishes empty, failed and paginated responses without sample fallback', async ({ page }) => {
  await page.addInitScript(() => { Reflect.deleteProperty(window, 'IntersectionObserver') })
  let mode = 'error'
  await page.route(/\/api\/posts\?/, route => {
    if (mode === 'error') return route.fulfill({ status: 500, json: {} })
    const cursor = new URL(route.request().url()).searchParams.get('cursor')
    const hasMore = mode === 'pages' && !cursor
    return route.fulfill({ json: { items: mode === 'empty' ? [] : [{ ...samplePosts[0], id: cursor ? '1' : '2' }],
      nextCursor: hasMore ? '2' : null, hasMore } })
  })
  await page.goto('/community')
  await expect(page.getByRole('alert')).toContainText('글 목록을 불러오지 못했어요')
  await expect(page.getByRole('article')).toHaveCount(0)
  mode = 'empty'
  await page.getByRole('button', { name: '다시 불러오기' }).click()
  await expect(page.getByText('첫 번째 음악을 들려주세요')).toBeVisible()
  mode = 'pages'
  await page.reload()
  await expect(page.getByRole('article')).toHaveCount(1)
  await page.getByRole('button', { name: '음악 더 보기' }).click()
  await expect(page.getByRole('article')).toHaveCount(2)
  await expect(page.getByRole('button', { name: '음악 더 보기' })).toHaveCount(0)
})
