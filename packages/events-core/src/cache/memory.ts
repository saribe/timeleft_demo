import type { CacheStore, CachedResponse } from '../ports.ts';

/** A cache store that lives as long as the process: for tests and Deno (ADR-0012). */
export function createMemoryCacheStore(): CacheStore {
  const entries = new Map<string, CachedResponse>();
  return {
    async get(key) {
      const entry = entries.get(key);
      return entry && { ...entry, headers: { ...entry.headers } };
    },
    async put(key, response) {
      entries.set(key, { ...response, headers: { ...response.headers } });
    },
  };
}
