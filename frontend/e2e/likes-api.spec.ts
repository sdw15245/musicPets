import { expect, test } from './test'
import { mockPlayers, signedInPreview } from './community-fixture'
import { mockAuth } from './auth-fixture'

test('likes wait for the API, preserve the count on failure, persist after reload, and cancel', async ({ page }) => {
  await signedInPreview(page)
  await mockPlayers(page)
  let calls = 0
  let fail = true
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/posts/1/like', async route => {
    calls++
    if (fail) return route.fulfill({ status: 500, json: {} })
    if (route.request().method() === 'PUT') await pending
    return route.fallback()
  })
  // Old local-only likes must not inflate the server's count or appear as saved likes.
  await page.addInitScript(() => localStorage.setItem('community-preview', JSON.stringify({ version: 0, state: { sessions: {
    'user:1': { posts: [], liked: ['1'], saved: [], comments: [] },
  } } })))
  await page.goto('/community')
  const post = page.getByRole('article', { name: '초록밤의 음악 공유' })
  const button = post.getByRole('button', { name: '공감 24', exact: true })
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await button.click()
  await expect(page.getByRole('alert')).toContainText('공감을 반영하지 못했어요')
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  fail = false
  await button.click()
  await expect(button).toBeDisabled()
  await expect(button).toHaveAttribute('data-loading')
  const otherPost = page.getByRole('article', { name: '리듬산책의 음악 공유' })
  const otherLike = otherPost.getByRole('button', { name: /^공감 / })
  await expect(otherLike).toBeEnabled()
  await otherLike.click()
  await expect(otherPost.getByRole('button', { name: '공감 33', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(button).toBeDisabled()
  expect(calls).toBe(2)
  release()
  await expect(post.getByRole('button', { name: '공감 25', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(post.getByRole('button', { name: '공감 25', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await post.getByRole('button', { name: '공감 25', exact: true }).click()
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  expect(calls).toBe(3)
})

test('a late like failure stays on its post until retry while another post remains liked', async ({ page }) => {
  await signedInPreview(page)
  await mockPlayers(page)
  let failFirstLike!: () => void
  const pending = new Promise<void>(resolve => { failFirstLike = resolve })
  await page.route('**/api/posts/1/like', async route => {
    await pending
    await route.fulfill({ status: 500, json: {} })
  }, { times: 1 })

  await page.goto('/community')
  const first = page.getByRole('article', { name: '초록밤의 음악 공유' })
  const second = page.getByRole('article', { name: '리듬산책의 음악 공유' })
  const firstLike = first.getByRole('button', { name: '공감 24', exact: true })
  const secondLiked = second.getByRole('button', { name: '공감 33', exact: true })
  await firstLike.click()
  await expect(firstLike).toBeDisabled()
  await second.getByRole('button', { name: /^공감 / }).click()
  await expect(secondLiked).toHaveAttribute('aria-pressed', 'true')

  failFirstLike()
  await expect(first.getByRole('alert')).toContainText('공감을 반영하지 못했어요')
  await expect(firstLike).toHaveAttribute('aria-pressed', 'false')
  await expect(second.getByRole('alert')).toHaveCount(0)
  await expect(secondLiked).toHaveAttribute('aria-pressed', 'true')

  await firstLike.click()
  await expect(first.getByRole('button', { name: '공감 25', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(first.getByRole('alert')).toHaveCount(0)
  await expect(secondLiked).toHaveAttribute('aria-pressed', 'true')
})

test('like and unlike update both cached detail and latest feed without another read', async ({ page }) => {
  await signedInPreview(page)
  await mockPlayers(page)
  const reads: string[] = []
  await page.route(/\/api\/posts(?:\/1|\?.*)$/, route => {
    if (route.request().method() === 'GET') reads.push(route.request().url())
    return route.fallback()
  })
  await page.goto('/community')
  const post = page.getByRole('article', { name: '초록밤의 음악 공유' })
  const open = post.getByRole('link', { name: '글 보기', exact: true })
  const like = post.getByRole('button', { name: '공감 24' })
  const unlike = post.getByRole('button', { name: '공감 25' })
  await expect(page.getByRole('radio', { name: '나와 같은 펫' })).toBeVisible()
  await expect(like).toBeEnabled()
  await open.click()
  // 주소는 지연 로딩 중에도 바뀌고 목록과 상세의 공감 버튼은 같은 이름이다.
  await expect(post.locator('.post-comments')).toBeVisible()
  await expect(like).toBeEnabled()
  reads.length = 0
  await like.click()
  await expect(unlike).toHaveAttribute('aria-pressed', 'true')
  await page.goBack()
  await expect(page.getByRole('heading', { name: '오늘, 어떤 음악 들었어요?' })).toBeVisible()
  await expect(unlike).toHaveAttribute('aria-pressed', 'true')
  await unlike.click()
  await expect(like).toHaveAttribute('aria-pressed', 'false')
  await open.click()
  await expect(post.locator('.post-comments')).toBeVisible()
  await expect(like).toHaveAttribute('aria-pressed', 'false')
  expect(reads).toEqual([])
})

test('reacting on the popular feed keeps the song, open comments and position without a ranking request', async ({ page }) => {
  await signedInPreview(page)
  await mockPlayers(page)
  const reads: string[] = []
  await page.route('**/api/posts/1/like', route => {
    return route.fulfill({ json: { liked: true, likes: 40 } })
  })
  await page.goto('/community?sort=popular')
  const post = page.getByRole('article', { name: '초록밤의 음악 공유' })
  await post.getByRole('button', { name: 'Everything 듣기' }).click()
  await post.getByRole('button', { name: '댓글 0개' }).click()
  const input = post.getByRole('textbox', { name: '댓글 입력' })
  await input.fill('듣고 있어요')
  const player = await post.locator('iframe').elementHandle()
  await page.route('**/api/posts?*', route => {
    reads.push(route.request().url())
    return route.fallback()
  })
  await post.getByRole('button', { name: '공감 24' }).click()
  await expect(post.getByRole('button', { name: '공감 40' })).toHaveAttribute('aria-pressed', 'true')
  await expect(input).toHaveValue('듣고 있어요')
  await post.getByRole('button', { name: '댓글 등록', exact: true }).click()
  await expect(post.getByRole('button', { name: '댓글 1개' })).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.post-byline strong').first()).toHaveText('리듬산책')
  expect(await player.evaluate(frame => frame.isConnected)).toBe(true)
  expect(reads).toEqual([])
})

test('popular order is refreshed after a like and another account sees the count without owning the like', async ({ page }) => {
  await signedInPreview(page)
  await mockPlayers(page)
  await page.goto('/community')
  const post = page.getByRole('article', { name: '초록밤의 음악 공유' })
  await post.getByRole('button', { name: '공감 24', exact: true }).click()
  await expect(post.getByRole('button', { name: '공감 25', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '정렬: 최신순' }).click()
  await page.getByRole('menuitem', { name: '인기순' }).click()
  await expect(page.locator('.post-byline strong').first()).toHaveText('리듬산책')
  await mockAuth(page, 'other-access')
  await page.reload()
  await expect(post.getByRole('button', { name: '공감 25', exact: true })).toHaveAttribute('aria-pressed', 'false')
})
