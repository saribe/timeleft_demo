import type { CacheStore, CachedResponse } from '../../ports.ts';

type CacheResponse = {
  text(): Promise<string>;
};

type BrowserCache = {
  match(key: string): Promise<CacheResponse | undefined>;
  put(key: string, response: CacheResponse): Promise<void>;
};

/** The structural subset of the browser Cache API this adapter needs. */
export type BrowserCacheStorage = {
  open(name: string): Promise<BrowserCache>;
};

/** Lets callers provide the native `Response` constructor without importing DOM types into core. */
export type CacheResponseFactory = (body: string) => CacheResponse;

const DEFAULT_CACHE_NAME = 'timeleft-event-catalog-v1';

/**
 * Stores each raw Event Catalog response as a JSON envelope in the browser Cache API.
 * Keeping metadata beside the body makes replacement atomic from the port's perspective.
 */
export function createBrowserCacheStore(
  cacheStorage: BrowserCacheStorage,
  responseFactory: CacheResponseFactory,
  cacheName = DEFAULT_CACHE_NAME,
): CacheStore {
  async function cache() {
    return cacheStorage.open(cacheName);
  }

  return {
    async get(key) {
      try {
        const response = await (await cache()).match(key);
        if (response === undefined) return undefined;

        const parsed: unknown = JSON.parse(await response.text());
        if (!isCachedResponse(parsed)) return undefined;
        return { body: parsed.body, headers: { ...parsed.headers }, storedAt: parsed.storedAt };
      } catch {
        return undefined;
      }
    },
    async put(key, response) {
      const serialized = JSON.stringify(response);
      await (await cache()).put(key, responseFactory(serialized));
    },
  };
}

function isCachedResponse(value: unknown): value is CachedResponse {
  if (typeof value !== 'object' || value === null) return false;
  const response = value as Record<string, unknown>;
  return (
    typeof response.body === 'string' &&
    typeof response.storedAt === 'number' &&
    typeof response.headers === 'object' &&
    response.headers !== null &&
    Object.values(response.headers).every((header) => typeof header === 'string')
  );
}
