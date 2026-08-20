import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";

const CACHE_SECONDS = 60;

function userTag(userId: string) {
  return `luka:user:${userId}`;
}

/**
 * Caches only data that is explicitly keyed by the authenticated user. The
 * user id is both part of the cache key and its invalidation tag, so data can
 * never be returned to a different account.
 */
export function cachedUserQuery<T>(
  key: string,
  userId: string,
  query: () => Promise<T>,
  revalidate = CACHE_SECONDS,
) {
  return unstable_cache(query, ["luka", key, userId], {
    revalidate,
    tags: [userTag(userId)],
  })();
}

/** Call after a mutation that changes cached financial configuration. */
export function invalidateUserCache(userId: string) {
  revalidateTag(userTag(userId), "max");
}
