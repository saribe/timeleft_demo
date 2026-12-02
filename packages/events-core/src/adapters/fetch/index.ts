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

/** An HTTP client over the platform's fetch (React Native, browsers, Node, Deno). */
export function createFetchHttpClient(fetch: FetchLike): HttpClient {
  return {
    async request({ url, headers }) {
      const response = await fetch(url, { method: 'GET', headers: { ...headers } });
      const responseHeaders: Record<string, string> = {};
      response.headers.forEach((value, name) => {
        responseHeaders[name.toLowerCase()] = value;
      });
      return { status: response.status, headers: responseHeaders, body: await response.text() };
    },
  };
}
