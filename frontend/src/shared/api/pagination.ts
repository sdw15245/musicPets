// Paged lists (posts, comments, notifications) share one response shape and one "next page" rule.
import * as z from 'zod/mini'

/** `{ items, page, hasMore }` for the given item schema. Extend it with `z.extend` for extra fields. */
export function pageSchema<T extends z.ZodMiniType>(item: T) {
  return z.object({ items: z.array(item), page: z.number(), hasMore: z.boolean() })
}

/** For `getNextPageParam`: the following page number, or undefined after the last page. */
export function nextPage(last: { page: number; hasMore: boolean }) {
  return last.hasMore ? last.page + 1 : undefined
}
