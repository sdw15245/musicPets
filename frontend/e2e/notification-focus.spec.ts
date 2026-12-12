import { expect, test } from './test'
import { mockPlayers, signedInPreview } from './community-fixture'
import type { CommunityComment } from '../src/features/community/schemas'

test.beforeEach(async ({ page }) => {
  await signedInPreview(page)
  await mockPlayers(page)
})

test('reply notification shows context and opens the target thread beyond page zero', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/notifications/unread-count', route => route.fulfill({ json: { count: 1 } }))
  await page.route('**/api/notifications?*', route => route.fulfill({ json: {
    items: [{ id: '1', actor: '밤산책', avatarSlug: 'mochi', kind: 'REPLY', postId: '1', commentId: '101',
      postPreview: 'Everything · 검정치마', commentPreview: '그 앨범의 다른 곡도 좋아요.', createdAt: '2026-11-07T00:00:00Z', read: false }],
    page: 0, hasMore: false, unreadCount: 1,
  } }))
  await page.route('**/api/notifications/1/read', route => route.fulfill({ status: 204 }))
  await page.route('**/api/posts/1/comments?*', route => {
    const url = new URL(route.request().url())
    expect(url.searchParams.get('focus')).toBe('101')
    return route.fulfill({ json: { page: 1, hasMore: false, items: [
      { id: '100', postId: '1', parentId: null, author: '음악 친구', avatarSlug: 'mochi', body: '다음 곡도 궁금해요.', createdAt: '2026-11-07T00:00:00Z', deleted: false, own: true },
      { id: '101', postId: '1', parentId: '100', author: '밤산책', avatarSlug: 'pip', body: '그 앨범의 다른 곡도 좋아요.', createdAt: '2026-11-07T00:01:00Z', deleted: false, own: false },
    ] } })
  })
  await page.goto('/notifications')
  const notification = page.locator('.notification-link')
  await expect(notification).toContainText('Everything · 검정치마')
  await expect(notification).toContainText('그 앨범의 다른 곡도 좋아요.')
  // The dot is the List row's suffix, beside the link.
  const unreadColor = await page.locator('.notification-card .notification-dot-unread').evaluate(dot => getComputedStyle(dot).backgroundColor)
  await expect(page.locator('.notification-dot')).toHaveCSS('background-color', unreadColor)
  for (const dot of ['.notification-dot', '.notification-card .notification-dot-unread']) {
    await expect(page.locator(dot).first()).toHaveCSS('width', '6px')
  }
  const bell = await page.locator('.notification-icon svg').boundingBox()
  const badge = await page.locator('.notification-dot').boundingBox()
  expect(badge!.x + badge!.width).toBeLessThanOrEqual(bell!.x + bell!.width)
  expect(badge!.y).toBeGreaterThanOrEqual(bell!.y)
  await notification.click()
  await expect(page).toHaveURL(/comment=101/)
  const target = page.locator('#comment-1-101')
  await expect(target).toBeFocused()
  await expect(target).toBeInViewport()
  await expect(target.locator('.comment-confirmation')).toHaveCount(1)
})

test('a reply stays in the focused conversation and a new root opens the latest page', async ({ page }) => {
  const original = { id: '1', postId: '1', parentId: null, author: '밤산책', avatarSlug: 'mochi',
    body: '오래된 대화', createdAt: '2026-11-07T00:00:00Z', deleted: false, own: false }
  const replies: CommunityComment[] = []
  const latest: CommunityComment[] = []
  const reads: (string | null)[] = []
  await page.route(/\/api\/posts\/1\/comments(?:\?.*)?$/, route => {
    if (route.request().method() === 'POST') {
      const { parentId, body } = route.request().postDataJSON()
      const saved = { ...original, id: parentId ? '22' : '23', parentId, body, own: true }
      if (parentId) replies.push(saved)
      else latest.push(saved)
      return route.fulfill({ status: 201, json: saved })
    }
    const focus = new URL(route.request().url()).searchParams.get('focus')
    reads.push(focus)
    return route.fulfill({ json: focus
      ? { page: 1, hasMore: false, items: [original, ...replies] }
      : { page: 0, hasMore: true, items: latest } })
  })
  await page.goto('/community/posts/1?comments=1&comment=1')
  await page.getByRole('button', { name: '답글', exact: true }).click()
  await page.getByRole('textbox', { name: '밤산책에게 답글' }).fill('대화에 답글')
  await page.getByRole('button', { name: '답글 등록' }).click()
  await expect(page.locator('#comment-1-22 .comment-body')).toHaveText('대화에 답글')
  await expect(page).toHaveURL(/comment=1$/)
  reads.length = 0
  await page.getByRole('textbox', { name: '댓글 입력' }).fill('새 원댓글')
  await page.getByRole('button', { name: '댓글 등록' }).click()
  await expect(page).toHaveURL(/\?comments=1$/)
  await expect(page.locator('#comment-1-23 .comment-body')).toHaveText('새 원댓글')
  await expect(page.locator('#comment-1-23 .comment-confirmation')).toBeVisible()
  expect(reads).toEqual([null])
})

test('a notification list in an unexpected shape shows the load failure notice', async ({ page }) => {
  await page.route('**/api/notifications/unread-count', route => route.fulfill({ json: { count: 0 } }))
  await page.route('**/api/notifications?*', route => route.fulfill({ json: { items: 'not-a-list', page: 0 } }))
  await page.goto('/notifications')
  await expect(page.getByText('알림을 불러오지 못했어요.')).toBeVisible()
  await expect(page.getByText('새로운 알림이 없어요')).toHaveCount(0)
})

test('a deleted notification target explains the missing comment and can open the regular list', async ({ page }) => {
  await page.route('**/api/posts/1/comments?*', route => {
    if (new URL(route.request().url()).searchParams.has('focus')) return route.fulfill({ status: 404, json: {} })
    return route.fulfill({ json: { page: 0, hasMore: false, items: [] } })
  })
  await page.goto('/community/posts/1?comments=1&comment=999')
  await expect(page.getByText('알림의 댓글을 찾을 수 없어요. 삭제된 댓글일 수 있어요.')).toBeVisible()
  await page.getByRole('link', { name: '전체 댓글 보기' }).click()
  await expect(page).toHaveURL(/\?comments=1$/)
  await expect(page.getByText('첫 댓글을 남겨보세요.')).toBeVisible()
})
