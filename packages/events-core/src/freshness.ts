import type { CachedResponse, HttpHeaders } from './ports.ts';

function seconds(value: string | undefined): number | undefined {
  if (value === undefined || !/^\s*\d+\s*$/.test(value)) return undefined;
  return Number(value) * 1000;
}

function maxAge(cacheControl: string | undefined): number | undefined {
  if (cacheControl === undefined) return undefined;
  if (/(?:^|,)\s*(?:no-cache|no-store)\s*(?:,|$)/i.test(cacheControl)) return 0;
  return seconds(/(?:^|,)\s*max-age\s*=\s*"?(\d+)"?/i.exec(cacheControl)?.[1]);
}

/**
 * When a cached response stops being fresh (ADR-0002): `max-age` minus `Age`, counted from `Date`,
 * never before `Date` itself. Without `max-age` the fallback TTL applies; without `Date`, the time
 * the response was stored.
 */
export function freshUntil({ headers, storedAt }: CachedResponse, fallbackTtlMs: number): number {
  const date = headers.date === undefined ? NaN : Date.parse(headers.date);
  const anchor = Number.isNaN(date) ? storedAt : date;
  const lifetime = maxAge(headers['cache-control']) ?? fallbackTtlMs;
  return anchor + Math.max(0, lifetime - (seconds(headers.age) ?? 0));
}

const CACHING_HEADERS = ['cache-control', 'etag', 'last-modified', 'date', 'age'] as const;

/** The conditional request headers that let the server answer 304 when the cached body is current. */
export function validatorsOf(headers: HttpHeaders): HttpHeaders {
  const validators: Record<string, string> = {};
  if (headers.etag !== undefined) validators['if-none-match'] = headers.etag;
  if (headers['last-modified'] !== undefined) validators['if-modified-since'] = headers['last-modified'];
  return validators;
}

/** The response headers the freshness policy reads, and so the ones worth caching. */
export function cachingHeaders(headers: HttpHeaders): HttpHeaders {
  const kept: Record<string, string> = {};
  for (const name of CACHING_HEADERS) {
    const value = headers[name];
    if (value !== undefined) kept[name] = value;
  }
  return kept;
}
