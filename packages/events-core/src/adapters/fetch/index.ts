import type { HttpClient } from '../../ports.ts';

/** The structural slice of WHATWG fetch this adapter uses, so the core needs no DOM types. */
export type FetchLike = (
  url: string,
  init: { method: 'GET'; headers: Record<string, string> },
) => Promise<{
  status: number;
  headers: { forEach(callback: (value: string, name: string) => void): void };
  text(): Promise<string>;
}>;

export type FetchHttpClientOptions = {
  /**
   * Stops a platform HTTP cache (OkHttp on Android, NSURLCache on iOS) from answering in place of
   * the server, so 304s reach the core. It sends `Cache-Control: no-cache` rather than fetch's
   * `cache` option, which React Native's fetch polyfill implements by appending `_=<timestamp>`
   * to the URL and so would defeat the CDN cache.
   */
  readonly bypassPlatformCache?: boolean;
};

/** An HTTP client over the platform's fetch (React Native, browsers, Node, Deno). */
export function createFetchHttpClient(fetch: FetchLike, options: FetchHttpClientOptions = {}): HttpClient {
  return {
    async request({ url, headers }) {
      const requestHeaders = options.bypassPlatformCache ? { ...headers, 'cache-control': 'no-cache' } : { ...headers };
      const response = await fetch(url, { method: 'GET', headers: requestHeaders });
      const responseHeaders: Record<string, string> = {};
      response.headers.forEach((value, name) => {
        responseHeaders[name.toLowerCase()] = value;
      });
      return { status: response.status, headers: responseHeaders, body: await response.text() };
    },
  };
}
